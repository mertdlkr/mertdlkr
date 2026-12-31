"""Only ship numeric conditions and local sunrise/sunset times."""
import datetime as dt
import json
import os
from pathlib import Path
import subprocess

url = ('https://api.open-meteo.com/v1/forecast?latitude=41.015&longitude=28.979'
       '&current=temperature_2m,weather_code,cloud_cover,is_day,wind_speed_10m,precipitation'
       '&daily=sunrise,sunset&timezone=Europe%2FIstanbul&forecast_days=2')
out = Path(os.getenv('RUNNER_TEMP', '.'))
def validate(payload):
    current = payload['current']
    stamp = dt.datetime.fromisoformat(current['time'])
    result = {k:float(current[k]) for k in ('temperature_2m','weather_code','cloud_cover','is_day','precipitation')}
    result['time'] = stamp.isoformat(timespec='minutes')
    daily = payload['daily']
    daily_values = {k:[dt.datetime.fromisoformat(x).isoformat(timespec='minutes') for x in daily[k]]
                    for k in ('sunrise','sunset')}
    daily_values['time'] = [s[:10] for s in daily_values['sunrise']]
    assert daily_values['time'] and len(daily_values['time'])==len(daily_values['sunset'])
    return {'current':result,'daily':daily_values}

if __name__ == '__main__':
    try:
        payload = json.loads(subprocess.check_output(['curl','--retry','2','--max-time','15','-fsSL',url]))
    except (ValueError,subprocess.CalledProcessError):
        # The client refreshes weather directly as well. A failed request must not blank the room.
        payload = json.loads(subprocess.check_output(['curl','--max-time','12','-fsSL',
            'https://mertdlkr.github.io/mertdlkr/snapshot.json']))['weather']
    (out/'weather.json').write_text(json.dumps(validate(payload),allow_nan=False))
    (out/'weather-url.txt').write_text(url)
