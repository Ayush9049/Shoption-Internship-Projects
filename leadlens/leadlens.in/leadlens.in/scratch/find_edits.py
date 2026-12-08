import json

edits = [480, 679, 685, 844, 846, 931, 971, 1023, 1050, 1092, 1154, 1208, 1212]

with open(r'C:\Users\PIYUSH\.gemini\antigravity-ide\brain\fde6324a-4cfd-4d3f-bfa6-d8555cec79be\.system_generated\logs\transcript_full.jsonl', 'r', encoding='utf-8') as f:
    for line in f:
        for step in edits:
            if f'"step_index":{step}' in line:
                obj = json.loads(line)
                for tc in obj.get('tool_calls', []):
                    args = tc.get('args', {})
                    print(f"=== STEP {step} ===")
                    print("DESC:", args.get('Description'))
                    # save to file
                    with open(f'scratch/step_{step}.json', 'w', encoding='utf-8') as out:
                        json.dump(args, out, indent=2)
