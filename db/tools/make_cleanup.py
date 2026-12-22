"""Builds db/migrations/002_cleanup.sql: one-off correction of the July 2026 data.
Usage: python3 make_cleanup.py live.json > ../migrations/002_cleanup.sql   (live.json = saved /api/athletes response)
All financial figures come from ProPublica's Nonprofit Explorer at generation time."""
import json, subprocess, sys, concurrent.futures as F

live = json.load(open(sys.argv[1]))
ch = {j['charities']['id']: j['charities'] for i in live for j in i['icon_charities']}
def q(v): return 'null' if v is None else str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'"

# name -> (new name, ein, country, website, donation page). A tax ID is given only where name and headquarters both match.
EXT = {
 'American Special Hockey Association': (None,'331111482','US','https://www.specialhockey.org/',None),
 'American Stroke Association': ('American Stroke Association (American Heart Association)','135613797','US','https://www.stroke.org/',None),
 'Big Brothers Big Sisters': ('Big Brothers Big Sisters of America','231365190','US','https://www.bbbs.org/','https://www.bbbs.org/get-involved/donate/'),
 'Blessings in a Backpack': (None,'261964620','US','https://www.blessingsinabackpack.org/',None),
 'Boys & Girls Clubs of America': (None,'135562976','US','https://www.bgca.org/','https://www.bgca.org/donate/'),
 'Boys & Girls Clubs of Greater Washington': (None,'530236759','US','https://bgcgw.org/',None),
 'Covenant House': (None,'132725416','US','https://www.covenanthouse.org/',None),
 'Feed the Children': (None,'736108657','US','https://www.feedthechildren.org/',None),
 'Friends of the Children': (None,None,'US','https://friendsofthechildren.org/',None),
 'GLSEN': (None,'043234202','US','https://www.glsen.org/',None),
 'Hershey Food Bank / Feeding America': ('Hershey Food Bank','232873568','US','https://www.hersheyfoodbank.org/',None),
 'Make-A-Wish Foundation': (None,'860481941','US','https://wish.org/','https://wish.org/donate'),
 'Protect Our Winters (POW)': (None,'208474909','US','https://protectourwinters.org/',None),
 'Second Harvest Food Bank': ('Second Harvest Food Bank of Greater New Orleans and Acadiana','720956468','US','https://no-hunger.org/',None),
 'Special Olympics': (None,'520889518','US','https://www.specialolympics.org/',None),
 "St. Jude Children's Research Hospital": (None,'620646012','US','https://www.stjude.org/',None),
 'United Way': ('United Way Worldwide','131635294','US','https://www.unitedway.org/',None),
 "Oishei Children's Hospital": (None,None,'US','https://www.ochbuffalo.org/',None),
 'Alex Morgan Foundation': (None,None,'US','https://www.alexmorganfoundation.org/',None),
 'Special Olympics / AZ Charities': ('Phoenix Suns Charities','860633919','US','https://www.nba.com/suns/foundation',None),
 'UNICEF': (None,None,'International','https://www.unicef.org/',None),
 'Save the Children / UNICEF': ('Save the Children',None,'International',None,None),
 'UNICEF Ireland': (None,None,'IE','https://www.unicef.ie/',None),
 'Wings for Life': (None,None,'AT','https://www.wingsforlife.com/en',None),
 'Mission 44 / Save the Children': ('Mission 44',None,'GB','https://mission44.org/',None),
 'Smile Foundation': (None,None,'IN','https://www.smilefoundationindia.org/',None),
 'Vicente Ferrer Foundation': (None,None,'ES','https://www.fundacionvicenteferrer.org/',None),
 'FareShare (UK)': ('FareShare',None,'GB','https://fareshare.org.uk/',None),
 'Jumpstart': ('Canadian Tire Jumpstart Charities',None,'CA','https://jumpstart.canadiantire.ca/',None),
 'Premiers de Cordée': (None,None,'FR','https://premiersdecordee.org/',None),
 'Japan Water Forum / Local Schools': ('Japan Water Forum',None,'JP','https://www.waterforum.jp/en/',None),
 'Play Academy with Naomi Osaka': (None,None,'International',None,None),
}
NEW = [('Feeding America','363673599','US','https://www.feedingamerica.org/'),('Edward Charles Foundation','264245043','US','https://edwardcharlesfoundation.org/')]
DEAD = ['The Carmelo Anthony Foundation Inc','Pitcch In Foundation Inc','Chris Evert Charities Inc','Dirk Nowitzki Foundation','Wins For Warriors Foundation','Magic Johnson Foundation','Maria Sharapova Foundation Inc']
SPORT = {
 'Hockey':'Alex Ovechkin,Connor McDavid,Sidney Crosby,Wayne Gretzky',
 'Basketball':'Anthony Davis,Bradley Beal,Charles Barkley,Damian Lillard,Devin Booker,Donovan Mitchell,Ja Morant,Jayson Tatum,Jimmy Butler,Joel Embiid,Kawhi Leonard,Luka Dončić,Michael Jordan,Paul George,Trae Young,Zion Williamson',
 'Snowboarding':'Chloe Kim','Soccer':'Christian Pulisic,Cristiano Ronaldo,Kylian Mbappé,Lionel Messi,Marcus Rashford,Megan Rapinoe',
 'Golf':'Collin Morikawa,Rory McIlroy','Wrestling':'John Cena','Motorsport':'Lewis Hamilton,Max Verstappen',
 'Football':'Deebo Samuel,Derrick Henry,Josh Allen,Justin Jefferson,Lamar Jackson,Micah Parsons,Nick Bosa,Saquon Barkley,Stefon Diggs,T.J. Watt,Tyreek Hill',
 'Baseball':'Mike Trout,Shohei Ohtani','Tennis':'Rafael Nadal','Gymnastics':'Simone Biles','Cricket':'Virat Kohli'}
AMBASSADOR = ['Alex Morgan','Chloe Kim','Connor McDavid','Cristiano Ronaldo','Damian Lillard','Kylian Mbappé','Lionel Messi','Mike Trout','Rory McIlroy']

def filing(ein):
    r = subprocess.run(['curl','-s','-m','20',f'https://projects.propublica.org/nonprofits/api/v2/organizations/{int(ein)}.json'],capture_output=True,text=True).stdout
    fs = json.loads(r).get('filings_with_data') or []
    if not fs: return None
    f = max(fs, key=lambda x: x['tax_prd'])
    e = f['totfuncexpns']; pd = f.get('contrpdpbks')
    ratio = round(pd/e,3) if f['formtype']==2 and e and pd is not None and 0 <= pd <= e else None
    return {'entity_type':['990','990-EZ','990-PF'][f['formtype']],'annual_revenue':f['totrevenue'],'total_expenses':e,'total_assets':f['totassetsend'],
            'net_assets':f['totassetsend']-(f['totliabend'] or 0),'grant_expense_ratio':ratio,'financials_year':f['tax_prd_yr']}

o = ["-- One-off correction of the July 2026 data. Generated by db/tools/make_cleanup.py. Run after 001_pipeline.sql.","begin;",
 "-- Only ever run once: stop if it has already been applied","do $$ begin if exists (select 1 from public.charities where financials_checked is not null) then raise exception 'cleanup already applied'; end if; end $$;"]
eins = {}
for c in ch.values():
    if c['propublica_url']:
        e = c['propublica_url'].rstrip('/').split('/')[-1].zfill(9); eins[e] = 1
        o.append(f"update public.charities set ein={q(e)} where name={q(c['name'])};")
for old,(name,ein,country,web,don) in EXT.items():
    assert any(c['name']==old for c in ch.values()), old
    s = [f"country={q(country)}", f"website={q(web)}", f"donation_url={q(don or web)}"]
    if ein: s += [f"ein={q(ein)}", f"propublica_url={q('https://projects.propublica.org/nonprofits/organizations/'+str(int(ein)))}"]; eins[ein]=1
    if name: s.append(f"name={q(name)}")
    o.append(f"update public.charities set {', '.join(s)} where name={q(old)};")
for n,e,c,w in NEW:
    eins[e]=1; o.append(f"insert into public.charities (name,ein,country,website,donation_url,propublica_url) values ({q(n)},{q(e)},{q(c)},{q(w)},{q(w)},{q('https://projects.propublica.org/nonprofits/organizations/'+str(int(e)))});")
o.append("update public.charities set donation_url=null where name in (" + ','.join(map(q,DEAD)) + ");")
o.append("-- Grant ratios had no traceable source. Only private foundations report the figure ProPublica publishes.\nupdate public.charities set grant_expense_ratio=null;")
with F.ThreadPoolExecutor(6) as p: got = dict(zip(eins, p.map(filing, eins)))
for e,f in got.items():
    if f: o.append(f"update public.charities set {', '.join(k+'='+q(v) for k,v in f.items())}, financials_checked=now() where ein={q(e)};")
    else: print('no filing data for', e, file=sys.stderr)
o.append("""
-- Descriptions: one was about a person rather than the charity; others called private foundations or a sponsored program a "public charity"
update public.charities set description=null where name='Save the Children';
update public.charities set description=replace(description,'public charity','private foundation') where entity_type='990-PF';
update public.charities set description=replace(description,'public charity','initiative') where name='Alex Morgan Foundation';""")
o.append("""
-- Icons
update public.icons set claimed=false;
update public.icons set name='Collin Morikawa' where name='Colin Morikawa';""")
for s,names in SPORT.items(): o.append(f"update public.icons set subcategory={q(s)} where subcategory is null and name in ({','.join(q(n) for n in names.split(','))});")
o.append(f"""
-- Relationships: four types
update public.icon_charities set relationship_type='Supporter' where relationship_type='Affiliated';
update public.icon_charities l set relationship_type='Ambassador' from public.icons i
  where i.id=l.icon_id and l.relationship_type='Supporter' and i.name in ({','.join(map(q,AMBASSADOR))});
create temp table _add(icon text, charity text, rel text, sig text) on commit drop;
insert into _add values
  ('Cristiano Ronaldo','UNICEF','Supporter',null),
  ('Lewis Hamilton','Save the Children','Supporter',null),
  ('Christian Pulisic','Feeding America','Supporter','Donated during crises.'),
  ('Michael Jordan','Make-A-Wish Foundation','Supporter','Donated over $10M+ to Make-A-Wish over his lifetime.'),
  ('Michael Jordan','Boys & Girls Clubs of America','Supporter',null),
  ('Sidney Crosby','Make-A-Wish Foundation','Supporter','Major donor and frequent wish granter in Pittsburgh.'),
  ('Joel Embiid','Boys & Girls Clubs of America','Supporter','Donated during the pandemic and beyond.');
insert into public.icon_charities (icon_id,charity_id,relationship_type,significance)
  select i.id,c.id,a.rel,a.sig from _add a join public.icons i on i.name=a.icon join public.charities c on c.name=a.charity on conflict (icon_id,charity_id) do nothing;
-- the slash-joined originals these replace
delete from public.charities where name in ('Make-A-Wish / Boys & Girls Clubs','Make-A-Wish Foundation / Food Banks','Boys & Girls Clubs / Local Shelters');
update public.icon_charities l set relationship_type='Founder' from public.icons i, public.charities c
  where i.id=l.icon_id and c.id=l.charity_id and ((i.name='Lewis Hamilton' and c.name='Mission 44') or (i.name='Naomi Osaka' and c.name='Play Academy with Naomi Osaka') or (i.name='Serena Williams' and c.name='Serena Williams Fund'));
update public.icon_charities l set significance='Launched with Nike and Laureus Sport for Good in 2020.',
  sources='[{{"url":"https://www.laureus.com/news/naomi-osaka-and-nike-partner-with-laureus-sport-for-good-to-create-play-academy-to-improve-the-sport-experience-for-girls","publisher":"Laureus"}}]'
  from public.charities c where c.id=l.charity_id and c.name='Play Academy with Naomi Osaka';
delete from public.charities where name='Naomi Osaka Foundation (Play Academy)';  -- same programme, listed twice
update public.charities set fiscal_sponsor_id=(select id from public.charities where name='Edward Charles Foundation') where name='Alex Morgan Foundation';
update public.icon_charities l set relationship_type='Fiscally sponsored program' from public.charities c where c.id=l.charity_id and c.name='Alex Morgan Foundation';
alter table public.icon_charities alter column relationship_type set not null;
alter table public.icon_charities add constraint relationship_types check (relationship_type in ('Founder','Fiscally sponsored program','Ambassador','Supporter'));

-- Existing ties have no recorded sources: queue every current icon for a sourced re-check
insert into private.funnel (name,name_key,category,subcategory,reason,source,icon_id,score)
  select name, private.key(name), category, subcategory, 'Live entry with no recorded sources', 'backfill', id, 60 from public.icons on conflict (name_key) do nothing;
commit;
notify pgrst, 'reload schema';""")
print('\n'.join(o))
