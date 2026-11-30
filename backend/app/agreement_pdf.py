from datetime import datetime, timezone
from html import escape
import re
from weasyprint import HTML


def agreement_id(data):
    value = str((data.get('info') or {}).get('id') or 'KP-record')
    return value if re.fullmatch(r'KP-[A-Za-z0-9_-]+', value) else 'KP-record'


def build_pdf(data):
    story = []
    def line(label, value=None):
        text = str(label) if value is None else f'{label}: {value}'
        story.append('<p>' + escape(text).replace('\n', '<br>') + '</p>')
    def section(text):
        story.append('<h2>' + escape(text) + '</h2>')
    a = data['agreement']; info = data.get('info') or {}; changes = data.get('changes', []); events = data.get('events', []); replays = data.get('replays', [])
    def amount(n): return f'INR {float(n or 0):,.2f}'
    story.append('<div class="brand">Kaam<span>Pakka</span></div>')
    line('Agreements made clear'); section('Job Agreement & Event History')
    line('Agreement ID', info.get('id','Not recorded')); line('Created', info.get('created_at','Not recorded')); line('Exported (UTC)', datetime.now(timezone.utc).isoformat())
    line('Status', 'Mutually confirmed' if data.get('worker_confirmed') and data.get('customer_approved') else 'DRAFT - Awaiting confirmation')
    section('01. Original agreement')
    for key,label in [('job_title','Job'),('work_description','Scope'),('completion_timeline','Completion timeline')]: line(label,a.get(key,'Not recorded'))
    for key,label in [('labour_cost','Labour'),('material_cost','Materials'),('other_cost','Other costs'),('total_cost','Original total')]: line(label,amount(a.get(key)))
    for q in a.get('questions_or_uncertainties',[]): line('Uncertainty',q)
    line('Original transcript',info.get('transcript','Not recorded')); line('Worker confirmed', 'Yes' if data.get('worker_confirmed') else 'No'); line('Customer approved','Yes' if data.get('customer_approved') else 'No')
    section('02. Additional work and revisions')
    if not changes: line('No proposals recorded.')
    for i,c in enumerate(changes,1):
        line(f'Proposal {i}',c.get('work_description','')); line('ID',c.get('id')); line('Revised from',c.get('revised_from') or 'None'); line('Status',c.get('status')); line('Amount',amount(c.get('additional_cost')))
        for key in ['created_at','decided_at','reason','worker_statement','customer_response','questions_or_uncertainties']:
            if c.get(key): line(key.replace('_',' ').capitalize(),c[key])
    section('03. Current recorded value')
    extra=sum(float(c.get('additional_cost') or 0) for c in changes if c.get('status')=='approved'); line('Approved additions',amount(extra)); line('Current total',amount(float(a.get('total_cost') or 0)+extra)); line('Only approved additions are included.')
    section('04. Event history')
    line('Agreement created',info.get('created_at','Not recorded'))
    for e in sorted(events,key=lambda e:e.get('timestamp','')): line(f"{e.get('timestamp',e.get('time',''))} | {e.get('role','')} | {e.get('type','')}",e.get('message',''))
    section('05. Dispute Replay')
    if not replays: line('No replay responses recorded.')
    for r in replays: line('Recorded',f"{r.get('timestamp','')} | {r.get('role','')}"); line('Question',r.get('question','')); line('AI explanation',r.get('answer',''))
    line('Prototype record of browser-session data, not a digitally signed legal certificate. AI explanations are not legal rulings.')
    title = agreement_id(data)
    css = """
    @page { size: A4; margin: 15mm 15mm 18mm; @bottom-left { content: '© 2026 KAAMPAKKA | Built in India'; color: #174B37; font-size: 8pt; } @bottom-right { content: 'Page ' counter(page); font-size: 8pt; color: #174B37; } }
    body { font-family: 'Noto Sans', 'Noto Sans Tamil', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Malayalam', sans-serif; font-size: 10pt; line-height: 1.5; color: #202820; overflow-wrap: anywhere; }
    p { margin: 0 0 7pt; } h2 { color: #174B37; font-size: 15pt; margin: 14pt 0 7pt; break-after: avoid; }
    .brand { color: #174B37; font-size: 29pt; font-weight: bold; } .brand span { color: #B66B3D; }
    """
    return HTML(string=f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><meta name="author" content="KaamPakka"><style>{css}</style></head><body>{"".join(story)}</body></html>').write_pdf()
