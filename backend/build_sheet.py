import openpyxl, sys, copy, datetime
from openpyxl.worksheet.table import Table, TableColumn, TableStyleInfo
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.styles import PatternFill, Font
from openpyxl.utils import get_column_letter as L
from openpyxl.comments import Comment

src, out, keep = sys.argv[1], sys.argv[2], sys.argv[3] == 'keep'
wb = openpyxl.load_workbook(src)
H = 4; LAST = 64
ORDER = ['Guest / Family Name','Name in Telugu / Hindi','& Family','Invite Language','Group','Phone','Total Pax',
 'Engagement','Home Functions','Wedding Day 1','Wedding Day 2',
 'Invite Sent','Opened','RSVP','Replied','Coming (pax)','Haldi','Puja','Sangeet','Wedding','Wants to Help','Message To','Message','Maybe Because',
 'Invite Link','Invite Code','Added By','Notes']
WEB = set(ORDER[12:13]+ORDER[14:27])
HIDE = {'Engagement','Invite Code','Added By'}
WIDTH = {'Guest / Family Name':26,'Name in Telugu / Hindi':20,'& Family':10,'Invite Language':17,'Group':20,'Phone':14,'Total Pax':10,
 'Home Functions':15,'Wedding Day 1':14,'Wedding Day 2':14,'Invite Sent':11,'Opened':17,'RSVP':14,'Replied':17,'Coming (pax)':12,
 'Haldi':9,'Puja':9,'Sangeet':9,'Wedding':9,'Wants to Help':13,'Message To':13,'Message':36,'Maybe Because':24,'Invite Link':44,'Notes':28}
NOTES = {'Guest / Family Name':'How the invite addresses them, e.g. "Ravi Mavayya" or "Lasya & Kiran". Typing a name here gives the row its invite link.',
 'Name in Telugu / Hindi':'Optional. Their name in Telugu or Hindi script, used when the invite is in that language.',
 '& Family':'Yes = the invite says "and family".','Invite Language':'Which language their invite opens in. Blank means Telugu + English.',
 'Total Pax':'How many people this invite covers. The reply form lets them choose up to this many.',
 'Home Functions':'Yes = invited to the Haldi (Sat 20 Feb morning).','Wedding Day 1':'Yes = invited to the Puja and the Sangeet (Sat 20 Feb evening).',
 'Wedding Day 2':'Yes = invited to the Wedding (Sun 21 Feb).','RSVP':'Filled in automatically when they reply on the website.',
 'Invite Link':'Their private invite link. Filled in by the website.','Invite Code':'Filled by the website. The link uses this code, so please don\'t edit it.'}
LANGS = ['Telugu + English','Telugu','Hindi + English','English']
pink = PatternFill('solid', fgColor='F6DDE8'); plum = Font(bold=True, color='5B2340')

for tab, tname, grp in [('Guests - Sridhar','GuestList_Sridhar','lst_Group_Sridhar'),('Guests - Manasa','GuestList_Manasa','lst_Group_Manasa')]:
    ws = wb[tab]
    oldh = {ws.cell(H,c).value: c for c in range(1, ws.max_column+1) if ws.cell(H,c).value}
    hstyle = ws.cell(H,1)._style; bstyle = ws.cell(H+1,1)._style
    # read rows
    rows = []
    for r in range(H+1, LAST+1):
        g = lambda h: ws.cell(r, oldh[h]).value if h in oldh else None
        name = g('Guest / Family Name')
        if not name or not keep: continue
        d = {h: g(h) for h in ORDER if h in oldh}
        d['Total Pax'] = (g('Adults') or 0) + (g('Kids') or 0) or None
        rows.append(d)
    # wipe sheet area from row H down, all columns
    old_t = ws.tables[tname]; del ws.tables[tname]
    ws.conditional_formatting = type(ws.conditional_formatting)()
    ws.data_validations.dataValidation = []
    for r in range(H, max(ws.max_row, LAST)+1):
        for c in range(1, max(ws.max_column, len(ORDER))+3):
            cell = ws.cell(r,c); cell.value = None
    for c in range(1, 40): ws.column_dimensions[L(c)].hidden = False
    # headers
    for i, h in enumerate(ORDER, 1):
        c = ws.cell(H, i, h); c._style = copy.copy(hstyle)
        if h in WEB: c.fill = pink; c.font = plum
        if h in NOTES: c.comment = Comment(NOTES[h], 'Wedding site')
        ws.column_dimensions[L(i)].width = WIDTH.get(h, 12)
        ws.column_dimensions[L(i)].hidden = h in HIDE
        for r in range(H+1, LAST+1): ws.cell(r, i)._style = copy.copy(bstyle)
    for j, d in enumerate(rows):
        for i, h in enumerate(ORDER, 1):
            if d.get(h) is not None: ws.cell(H+1+j, i, d[h])
    n = len(ORDER); col = {h: L(i) for i, h in enumerate(ORDER, 1)}
    rng = lambda h: f'{col[h]}{H+1}:{col[h]}{LAST}'
    t = Table(displayName=tname, name=tname, ref=f'A{H}:{L(n)}{LAST}')
    t.tableStyleInfo = TableStyleInfo(name=tab + '-style', showFirstColumn=True, showLastColumn=True, showRowStripes=True, showColumnStripes=False)
    t.tableColumns = [TableColumn(id=i, name=h) for i, h in enumerate(ORDER, 1)]; t.autoFilter = None
    ws.add_table(t)
    def nm(k):  # the list's current values, written inline (Google drops cross-tab list ranges on import)
        sh, rg = wb.defined_names[k].attr_text.split('!'); vals = [c.value for row in wb[sh.strip("'")][rg.replace('$', '')] for c in row if c.value]
        return '"' + ','.join(str(v) for v in vals) + '"'
    for f, cells in [(nm(grp), [rng('Group')]), (nm('lst_YesNo'), [rng(h) for h in ['Engagement','Home Functions','Wedding Day 1','Wedding Day 2','Invite Sent']]),
                     (nm('lst_RSVP'), [rng('RSVP')]), ('"'+','.join(LANGS)+'"', [rng('Invite Language')]), ('"Yes,No"', [rng('& Family'), rng('Wants to Help')])]:
        dv = DataValidation(type='list', formula1=f, allow_blank=True); [dv.add(x) for x in cells]; ws.add_data_validation(dv)
    rs = rng('RSVP'); top = f'{col["RSVP"]}{H+1}'
    for word, bg, fg in [('Not Attending','F8D7DA','8A1C2B'),('Attending','D8EFDD','1F6B3A'),('Maybe','FCEBC7','7C5300'),('Pending','EEEEEE','555555')]:
        ws.conditional_formatting.add(rs, FormulaRule(formula=[f'EXACT({top},"{word}")'], fill=PatternFill('solid', fgColor=bg), font=Font(color=fg), stopIfTrue=True))
    for h in ['Invite Code','Phone']:
        for r in range(H+1, LAST+1): ws[f'{col[h]}{r}'].number_format = '@'
    ws.freeze_panes = f'B{H+1}'
    ws['A2'] = 'One row per invite. Type a name and the row gets its private invite link. Pink columns are filled in by the website when guests open the invite and reply.'

# reply log
lg = wb.create_sheet('Website RSVPs')
cols = ['When','Invite Code','Name','Side','Haldi','Puja','Sangeet','Wedding','Coming (pax)','Maybe Because','Message To','Message','Wants to Help','Language']
for i, h in enumerate(cols, 1):
    c = lg.cell(1, i, h); c.fill = pink; c.font = plum; lg.column_dimensions[L(i)].width = 36 if h == 'Message' else 14
lg.freeze_panes = 'A2'

# Haldi date
ev = wb['Events']
for r in range(5, ev.max_row+1):
    if ev.cell(r,1).value == 'Home Functions': ev.cell(r,2).value = datetime.datetime(2027,2,20)

# tab order
front = ['Home','Dashboard - Sridhar','Dashboard - Manasa','Guests - Sridhar','Guests - Manasa','Website RSVPs']
wb._sheets = [wb[s] for s in front] + [s for s in wb._sheets if s.title not in front]
wb.active = 0
wb.save(out)
print('saved', out)
