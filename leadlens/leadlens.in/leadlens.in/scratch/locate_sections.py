with open('app/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines, 1):
    for term in ['<Navbar', '<HeroSection', '<ConversationsViewSection', '<AiSentimentSection', '<LeadManagementSection', '<WhatsAppCampaignsSection', '<CustomerInteractionsSection', '<PricingSection', '<PricingFaqSection', '<BookDemoCtaSection', '<Footer', '<section']:
        if term.lower() in l.lower():
            safe_l = l.strip()[:80].encode('ascii', errors='replace').decode()
            print(f"Line {i}: {safe_l}")
            break
