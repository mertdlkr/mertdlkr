"""Summarize activity without publishing repository or commit identifiers."""
import datetime as dt
from zoneinfo import ZoneInfo
import subprocess, json, time, collections, pathlib, sys, os
out=pathlib.Path(os.environ.get("RUNNER_TEMP", "."))
tz=ZoneInfo("Europe/Istanbul")
now=dt.datetime.now(tz)
end=now.date()
start=end-dt.timedelta(days=364)
# Aggregate-only history from the last complete reading across accounts.
# Count later commits with the scoped reader, never twice on the cutover day.
history=json.loads(os.environ.get('PROFILE_HISTORY') or '{}')
through=dt.datetime.fromisoformat(history['through']) if history else dt.datetime.min.replace(tzinfo=tz)
earliest=max(start,through.astimezone(tz).date())
cutoff=(earliest-dt.timedelta(days=3)).isoformat()+'T00:00:00Z'
def query(gql):
    data=json.dumps(dict(query=gql))
    for i in range(4):
        r=subprocess.run(['gh','api','graphql','--input','-'],input=data,text=True,capture_output=True,timeout=45)
        if not r.returncode:
            obj=json.loads(r.stdout)
            if not obj.get('errors'): return obj['data']
        time.sleep(2**i)
    raise SystemExit('Incomplete response from GitHub. No file updated.')
def atom(path,obj):
    p=out/path
    tmp=p.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
    tmp.replace(p)
calendar_only='--contributions' in sys.argv
v=query("""{user(login:"mertdlkr"){
    id login createdAt
    owned:repositories(isFork:false,ownerAffiliations:[OWNER]){totalCount}
    public:repositories(privacy:PUBLIC,isFork:false,ownerAffiliations:[OWNER]){totalCount}
}}""")['user']
assert v['login']=='mertdlkr'
since=dt.datetime.fromisoformat(v['createdAt'].replace('Z','+00:00')).astimezone(tz).date()

# GitHub limits each contribution calendar to a year. Request disjoint ranges
# and count each returned calendar day once, including leap days. GitHub already
# includes visible private activity in contributionCount.
periods=[]
for year in range(since.year,end.year+1):
    first=max(since,dt.date(year,1,1))
    last=min(end,dt.date(year,12,31))
    periods.append(f'y{year}:contributionsCollection(from:"{first}T00:00:00Z",to:"{last}T23:59:59Z")'
                   '{contributionCalendar{weeks{contributionDays{date contributionCount}}}}')
calendars=query('{user(login:"mertdlkr"){'+' '.join(periods)+'}}')['user']
daily_activity={}
annual=collections.Counter()
for collection in calendars.values():
    for week in collection['contributionCalendar']['weeks']:
        for day in week['contributionDays']:
            date=dt.date.fromisoformat(day['date'])
            if since<=date<=end:
                assert date not in daily_activity
                daily_activity[date]=day['contributionCount']
                annual[date.year]+=day['contributionCount']
assert len(daily_activity)==(end-since).days+1
# Only the recent 365 days are published individually for the lower calendar.
shared=[daily_activity.get(start+dt.timedelta(days=n),0) for n in range(365)]
def save(counts,kind):
    assert len(counts)==365
    summary={'shared':shared,'start':start.isoformat(),'end':end.isoformat(),'counts':counts,'kind':kind,
        'total':sum(counts),'contributions':sum(annual.values()),'active':sum(1 for n in daily_activity.values() if n),
        'since':since.isoformat(),'annual':[annual[y] for y in range(since.year,end.year+1)],
        'ownedRepos':v['owned']['totalCount'],'publicRepos':v['public']['totalCount']}
    atom('activity.json',summary)
    print('Verified daily '+kind+' and lifetime activity.')
if calendar_only:
    save(shared,'contributions')
    sys.exit(0)
if query('{viewer{login}}')['viewer']['login']!='mertdlkr':
    sys.exit('Wrong account for PROFILE_READ.')
user=v['id']
# Fetch opaque identifiers only. No repository name, URL, commit text or author details.
repos={}
private_visible=False
for field,args in [('repositories','affiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER]'),('repositoriesContributedTo','contributionTypes:[COMMIT],includeUserRepositories:true')]:
    cursor=None
    while True:
        page=query('{viewer{'+field+'('+args+',first:100,after:'+json.dumps(cursor)+'){pageInfo{hasNextPage endCursor} nodes{id isPrivate pushedAt}}}}')['viewer'][field]
        for r in page['nodes']:
            if not r: continue  # Outside the fine-grained reader's installation.
            if r['isPrivate']:private_visible=True
            if r.get('pushedAt') and r['pushedAt']<cutoff: continue
            repos[r['id']]=r['isPrivate']
        if not page['pageInfo']['hasNextPage']:break
        cursor=page['pageInfo']['endCursor']
# Also find contributions to public projects no longer listed as an affiliation.
# Only pass repository node IDs on to the same default-branch verification.
def discover_public(first,last):
    page=1
    q='author:mertdlkr is:public author-date:'+first.isoformat()+'..'+last.isoformat()
    while True:
        for retry in range(4):
            result=subprocess.run(['gh','api','--method','GET','search/commits','-f','q='+q,
                '-F','per_page=100','-F','page='+str(page),'--jq',
                '{total:.total_count,partial:.incomplete_results,ids:[.items[].repository.node_id]|unique}'],
                text=True,capture_output=True,timeout=45)
            if not result.returncode:
                data=json.loads(result.stdout)
                if not data['partial']:break
            time.sleep(2**retry)
        else:sys.exit('Incomplete public search. Previous snapshot kept.')
        if data['total']>1000 and last>first:
            middle=first+(last-first)//2
            discover_public(first,middle)
            discover_public(middle+dt.timedelta(days=1),last)
            return
        for rid in data['ids']:repos[rid]=False
        if page*100>=min(data['total'],1000):break
        page+=1
discover_public(earliest-dt.timedelta(days=1),end+dt.timedelta(days=1))
queue=collections.deque((rid,None) for rid in repos)
seen={}
while queue:
    take=[queue.popleft() for _ in range(min(len(queue),8))]
    pieces=[]
    for j,(rid,cur) in enumerate(take):
        parts='r%d:node(id:%s){... on Repository{id defaultBranchRef{target{ ... on Commit{history(first:100,since:%s,author:{id:%s},after:%s){pageInfo{hasNextPage endCursor}nodes{oid authoredDate}}}}}}}'%(j,json.dumps(rid),json.dumps(cutoff),json.dumps(user),json.dumps(cur))
        pieces.append(parts)
    batch=query('{'+ ' '.join(pieces)+'}')
    for j,(rid,cur) in enumerate(take):
        r=batch['r'+str(j)]
        assert r and r['id']==rid
        if not r['defaultBranchRef']:continue
        hist=r['defaultBranchRef']['target']['history']
        for commit in hist['nodes']:
            authored=dt.datetime.fromisoformat(commit['authoredDate'].replace('Z','+00:00'))
            if authored<=through:continue
            date=authored.astimezone(tz).date()
            if not start<=date<=end:continue
            oid=commit['oid']
            # If a fork contains the same commit, count it only once.
            seen[oid]=date
        if hist['pageInfo']['hasNextPage']:queue.append((rid,hist['pageInfo']['endCursor']))
if not private_visible:
    sys.exit('Private repositories unavailable to the reader.')
daily=collections.Counter(seen.values())
if history:
    first=dt.date.fromisoformat(history['start'])
    assert len(history['counts'])==365 and first+dt.timedelta(days=364)==through.astimezone(tz).date()
    for i,value in enumerate(history['counts']):
        assert type(value) is int and value>=0
        daily[first+dt.timedelta(days=i)]+=value
save([daily[start+dt.timedelta(days=n)] for n in range(365)],'commits')
