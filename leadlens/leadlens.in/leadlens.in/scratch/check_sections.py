with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, line in enumerate(lines, start=1):
    for keyword in ['<section', '</section', 'CentralisedControlSection', 'MobileShowcase', 'BookDemoCtaSection', 'PricingSection', 'PricingFaqSection', 'WHAT WE PROVIDE', 'Powerful Features', 'Command Center', 'Every Insight in your pocket', 'Designed for call operations', 'Visibility Ends', 'Pricing Plans']:
        if keyword.lower() in line.lower():
            safe_line = line.strip()[:100].encode('ascii', errors='replace').decode()
            print(f"{i}: {safe_line}")
            break
