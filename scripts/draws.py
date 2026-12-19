"""Download the last 200 draws per game, oldest first. No user or ticket data."""
import json
import subprocess
from pathlib import Path

SPORT = {'dlt': ('85','超级大乐透'), 'pl3': ('35','排列3'), 'pl5': ('350133','排列5'), 'qxc': ('04','7星彩')}
WELFARE = {'ssq':'双色球', 'fc3d':'3D', 'qlc':'七乐彩', 'kl8':'快乐8'}

def page(key, number):
    if key in SPORT:
        game, name = SPORT[key]
        url = f'https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo={game}&provinceId=0&pageSize=100&isVerify=1&pageNo={number}'
    else:
        game = '3d' if key == 'fc3d' else key
        name = WELFARE[key]
        url = f'https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name={game}&issueCount=200&pageNo={number}&pageSize=100&systemType=PC'
    data = json.loads(subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','20',url]))
    rows = data['value']['list'] if key in SPORT else data['result']
    if len(rows) != 100:
        raise ValueError(f'{key}: incomplete page')
    for r in rows:
        if key in SPORT:
            title, issue, day, balls = (r[k] for k in ('lotteryGameName','lotteryDrawNum','lotteryDrawTime','lotteryDrawResult'))
        else:
            title, issue, day, balls = r['name'], r['code'], r['date'], r['red'].replace(',', ' ')
            if key == 'ssq':
                balls += ' ' + r['blue']
        if title != name:
            raise ValueError(f'{key}: different game')
        yield [issue, day[:10], *map(int,balls.split())]

if __name__ == '__main__':
    draws = {}
    for key in [*SPORT,*WELFARE]:
        draws[key] = list(reversed([*page(key,1), *page(key,2)]))
        print(key,*draws[key][-1][:2])
    target = Path('draws.json')
    target.write_text(json.dumps(draws,separators=(',',':'))+'\n')
