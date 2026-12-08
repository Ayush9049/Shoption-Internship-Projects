import json

with open(r'C:\Users\PIYUSH\.gemini\antigravity-ide\brain\fde6324a-4cfd-4d3f-bfa6-d8555cec79be\.system_generated\logs\transcript_full.jsonl', 'r', encoding='utf-8') as f:
    for line in f:
        if '2026-10-24T12:58:11' in line:
            obj = json.loads(line)
            content = obj.get('content', '')
            # Write this content to a file so we have the exact 1303 lines!
            # Strip line numbers if present
            lines = content.split('\n')
            extracted = []
            for l in lines:
                if ': ' in l and l.split(': ')[0].strip().isdigit():
                    extracted.append(l.split(': ', 1)[1])
            print("Extracted lines count:", len(extracted))
            if extracted:
                with open('scratch/page_1303_extracted.tsx', 'w', encoding='utf-8') as out:
                    out.write('\n'.join(extracted))
