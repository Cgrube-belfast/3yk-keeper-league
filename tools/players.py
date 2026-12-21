# Regenerates window.LEAGUE.players in data.js. Run from the repo root after downloading
# https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_YEAR.csv
# for every league season into ./nfl/ (not committed). Requires pandas.
import pandas as pd, json, re, sys
data=open('data.js').read()
L=json.loads(data[data.index('{'):data.index(';window.LEAGUE.players') if ';window.LEAGUE.players' in data else data.rindex('}')+1])
def norm(n): 
    n=re.sub(r"[.'’,-]","",n.lower()); n=re.sub(r"\b(jr|sr|ii|iii|iv|v)\b","",n); return " ".join(n.split())
POS={'QB','RB','WR','TE','K','FB'}
out={}
for s in L['seasons']:
    y=s['year']; M=s['managers']
    drafted={}
    for p in s['draft']: drafted.setdefault(norm(p['pl']),(M.get(p['t'],p['t']),p['r'],p['k']))
    d=pd.read_csv(f'nfl/stats_player_week_{y}.csv',low_memory=False).fillna(0)
    last=16 if y<=2020 else 17
    d=d[(d.season_type=='REG')&(d.week<=last)&(d.position.isin(POS))].copy()
    d.loc[d.position=='FB','position']='RB'
    fl=d.sack_fumbles_lost+d.rushing_fumbles_lost+d.receiving_fumbles_lost
    d['pts']=(d.passing_yards/25+5*(d.passing_yards>=400)+4*d.passing_tds-d.passing_interceptions
     +d.rushing_yards/10+5*(d.rushing_yards>=125)+6*d.rushing_tds
     +d.receptions+d.receiving_yards/10+5*(d.receiving_yards>=150)+6*d.receiving_tds
     +6*d.special_teams_tds+2*(d.passing_2pt_conversions+d.rushing_2pt_conversions+d.receiving_2pt_conversions)
     -2*fl+6*d.fumble_recovery_tds+d.fg_made_distance/10+d.pat_made).round(2)
    def line(r):
        parts=[]
        if r.attempts: parts.append(f"{int(r.completions)}/{int(r.attempts)}, {int(r.passing_yards)} pass yds, {int(r.passing_tds)} TD"+(f", {int(r.passing_interceptions)} INT" if r.passing_interceptions else ""))
        if r.carries: parts.append((f"{int(r.carries)}-{int(r.rushing_yards)}" if r.rushing_yards>=0 else f"{int(r.carries)} for {int(r.rushing_yards)}")+" rush"+(f", {int(r.rushing_tds)} TD" if r.rushing_tds else ""))
        if r.receptions: parts.append(f"{int(r.receptions)}-{int(r.receiving_yards)} rec"+(f", {int(r.receiving_tds)} TD" if r.receiving_tds else ""))
        if r.special_teams_tds: parts.append(f"{int(r.special_teams_tds)} return TD")
        if r.fg_made: parts.append(f"{int(r.fg_made)} FG ({r.fg_made_list}), {int(r.pat_made)} XP")
        return "; ".join(parts)
    def who(n):
        x=drafted.get(norm(n)); return [x[0],x[1],x[2]] if x else None
    top=d.sort_values('pts',ascending=False)
    keep=pd.concat([top.head(25)]+[top[top.position==p].head(5) for p in ['QB','RB','WR','TE','K']]).drop_duplicates(subset=['player_id','week'])
    games=[{'pl':r.player_display_name,'pos':r.position,'tm':r.team,'opp':r.opponent_team,'wk':int(r.week),'pts':float(r.pts),'line':line(r),'d':who(r.player_display_name)} for r in keep.itertuples()]
    g=d.groupby(['player_id','player_display_name']).agg(pos=('position','last'),tm=('team','last'),pts=('pts','sum'),gp=('week','nunique')).reset_index().sort_values('pts',ascending=False)
    keepS=pd.concat([g.head(20)]+[g[g.pos==p].head(5) for p in ['QB','RB','WR','TE','K']]).drop_duplicates(subset=['player_id'])
    season=[{'pl':r.player_display_name,'pos':r.pos,'tm':r.tm,'pts':round(float(r.pts),2),'gp':int(r.gp),'d':who(r.player_display_name)} for r in keepS.itertuples()]
    out[str(y)]={'thru':int(d.week.max()),'last':last,'games':games,'season':season}
    print(y,out[str(y)]['thru'],games[0]['pl'],games[0]['pts'],season[0]['pl'],season[0]['pts'],sum(1 for x in season[:20] if x['d']), file=sys.stderr)
js=json.dumps(out,ensure_ascii=False,separators=(',',':'))
base=data[:data.index(';window.LEAGUE.players')+1] if ';window.LEAGUE.players' in data else data.rstrip().rstrip(';')+';'
open('data.js','w').write(base+'window.LEAGUE.players='+js+';\n')
