// Learning content for Security Pulse. Plain text only (rendered with textContent/escaping).
// Every link was checked (HTTP 200) on 2026-12-09. Re-check them now and then.
window.LEARN = {
  glossary: {
    'CVE': 'A public ID number for one specific security flaw, like a tracking number for a bug. Example: CVE-2024-12345.',
    'CVSS': 'A 0 to 10 score for how bad a flaw is if used. 9 and up is critical. It says nothing about whether anyone is actually attacking it.',
    'EPSS': 'A percentage estimate of how likely a flaw is to be attacked in the next 30 days. Useful for deciding what to fix first.',
    'KEV': 'CISA’s list of flaws that are known to be attacked right now. If something you use is on it, update today.',
    'RCE': 'Remote code execution: an attacker can run their own commands on your device or server from far away. Among the worst kinds of flaw.',
    'zero-day': 'A flaw attackers found before the maker did, so no fix exists yet. The maker had "zero days" to prepare.',
    'ransomware': 'Malware that locks your files and demands money to unlock them. Many gangs now also steal the files and threaten to publish them.',
    'phishing': 'A fake email, text or site that tricks you into giving a password or clicking something harmful.',
    'botnet': 'A large group of hacked devices, secretly controlled by one attacker, used to attack others or send spam.',
    'backdoor': 'A hidden way into a system that skips the normal login.',
    'MFA': 'Multi-factor authentication: a second proof, like a code on your phone, on top of your password.',
    'XSS': 'Cross-site scripting: an attacker sneaks code into a web page that then runs in other people’s browsers.',
    'SQL injection': 'Typing database commands into a form so the website hands over data it should not.',
    'infostealer': 'Malware that quietly copies saved passwords, cookies and crypto wallets from your device.',
  },

  // One entry per tag the build script can assign.
  tags: {
    ransomware: {
      title: 'Ransomware',
      simple: 'Criminals lock a company’s or person’s files and ask for money to unlock them.',
      how: 'Usually it starts with a phishing email or an unpatched server. The attacker gets in, quietly copies files, then locks everything and leaves a ransom note.',
      doThis: 'Keep backups that are not connected to your computer, turn on MFA, and install updates.',
      resources: [
        { label: 'CISA #StopRansomware', url: 'https://www.cisa.gov/stopransomware' },
        { label: 'MITRE ATT&CK (how attackers work)', url: 'https://attack.mitre.org/' },
      ],
    },
    zero_day: {
      title: 'Zero-day',
      simple: 'A flaw that attackers are using before the software maker has a fix.',
      how: 'Researchers or criminals find an unknown flaw. Until a patch ships, nobody can fully protect themselves, so attackers get a head start.',
      doThis: 'Install updates the day they appear, and reduce what is exposed (close unused apps and browser extensions).',
      resources: [
        { label: 'CISA list of flaws being attacked', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' },
        { label: 'CVE Program', url: 'https://www.cve.org/' },
      ],
    },
    phishing: {
      title: 'Phishing',
      simple: 'A message that pretends to be someone you trust to get you to hand over a password or click.',
      how: 'The attacker copies a bank, delivery firm or boss, adds urgency ("your account will close"), and links to a fake login page.',
      doThis: 'Do not click the link. Open the real site yourself. Use MFA so a stolen password alone is not enough.',
      resources: [
        { label: 'CISA: recognize and report phishing', url: 'https://www.cisa.gov/secure-our-world/recognize-and-report-phishing' },
        { label: 'CISA: turn on MFA', url: 'https://www.cisa.gov/secure-our-world/turn-mfa' },
      ],
    },
    breach: {
      title: 'Data breach',
      simple: 'Private data, such as emails, passwords or ID numbers, was stolen or exposed.',
      how: 'Through a hacked server, a stolen password, a mistake like a public database, or an insider. The data is then sold or published.',
      doThis: 'Check if you are affected, change that password everywhere you reused it, and use a password manager.',
      resources: [
        { label: 'Have I Been Pwned', url: 'https://haveibeenpwned.com/' },
        { label: 'CISA: use strong passwords', url: 'https://www.cisa.gov/secure-our-world/use-strong-passwords' },
      ],
    },
    malware: {
      title: 'Malware',
      simple: 'Harmful software: it spies on you, steals data or takes control of your device.',
      how: 'It arrives through fake downloads, infected attachments or poisoned ads, then hides and quietly does its job.',
      doThis: 'Only install software from official sources and keep your system updated.',
      resources: [
        { label: 'MITRE ATT&CK', url: 'https://attack.mitre.org/' },
        { label: 'CISA: Secure Our World', url: 'https://www.cisa.gov/secure-our-world' },
      ],
    },
    exploit: {
      title: 'Exploit',
      simple: 'A trick or tool that uses a flaw in software to do something the maker never intended.',
      how: 'The attacker sends specially crafted data that breaks a program in a predictable way, which can let them run their own commands.',
      doThis: 'Update fast. If you run servers, check the CISA list first because those flaws are being used now.',
      resources: [
        { label: 'OWASP Top 10 (common web flaws)', url: 'https://owasp.org/www-project-top-ten/' },
        { label: 'CISA list of flaws being attacked', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' },
      ],
    },
    cve: {
      title: 'Vulnerability with a CVE',
      simple: 'A known flaw that has a public ID so everyone can talk about the same bug.',
      how: 'Someone reports the flaw, it gets a CVE number, a score, and (hopefully) a fix from the maker.',
      doThis: 'Look at three things: how bad (CVSS), is it attacked now (KEV), and how likely (EPSS). Then check if you use the affected product.',
      resources: [
        { label: 'What CVSS scores mean', url: 'https://www.first.org/cvss/' },
        { label: 'What EPSS means', url: 'https://www.first.org/epss/' },
        { label: 'CVE Program', url: 'https://www.cve.org/' },
      ],
    },
    vuln: {
      title: 'Vulnerability',
      simple: 'A weakness in software or a system that an attacker could use.',
      how: 'It is usually a coding mistake or a bad setting. It only matters if the weak product is one you use and it can be reached.',
      doThis: 'Update the affected product. If no fix exists, read the vendor’s workaround.',
      resources: [
        { label: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' },
        { label: 'What CVSS scores mean', url: 'https://www.first.org/cvss/' },
      ],
    },
    patch: {
      title: 'Patch or update',
      simple: 'The maker released a fix. The fastest, cheapest defence there is.',
      how: 'Attackers read patch notes and build attacks against people who have not updated yet, often within days.',
      doThis: 'Turn on automatic updates for your phone, computer, browser and router.',
      resources: [
        { label: 'CISA: update your software', url: 'https://www.cisa.gov/secure-our-world/update-software' },
        { label: 'NCSC: top tips for staying secure', url: 'https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online' },
      ],
    },
    generic: {
      title: 'Security news',
      simple: 'General security news. It does not match a specific attack type.',
      how: '',
      doThis: 'Read the source article, then check if it affects products you use.',
      resources: [{ label: 'CISA: Secure Our World', url: 'https://www.cisa.gov/secure-our-world' }],
    },
  },

  // Most serious first: the card explains the first of these that the article has.
  tagPriority: ['ransomware', 'zero_day', 'phishing', 'breach', 'malware', 'exploit', 'cve', 'vuln', 'patch', 'generic'],

  roadmap: [
    {
      stage: 'Stage 1: Protect yourself (a weekend, no tech background needed)',
      goal: 'Be hard to attack and spot the most common scams.',
      steps: [
        'Turn on MFA for email, banking and social accounts.',
        'Start using a password manager and make every password unique.',
        'Turn on automatic updates everywhere.',
        'Learn the signs of phishing, then check your email on Have I Been Pwned.',
      ],
      links: [
        { label: 'CISA: Secure Our World', url: 'https://www.cisa.gov/secure-our-world' },
        { label: 'EFF Surveillance Self-Defense', url: 'https://ssd.eff.org/' },
        { label: 'Have I Been Pwned', url: 'https://haveibeenpwned.com/' },
      ],
    },
    {
      stage: 'Stage 2: Understand how attacks work (2 to 4 weeks)',
      goal: 'Read the news and know what is really going on.',
      steps: [
        'Learn how the web works: browsers, servers, logins, cookies.',
        'Read the OWASP Top 10 (the most common web flaws) with the plain-language intro.',
        'Learn what CVE, CVSS, EPSS and KEV mean (they appear on this dashboard).',
        'Skim MITRE ATT&CK to see the stages of a real attack.',
      ],
      links: [
        { label: 'roadmap.sh: cyber security roadmap', url: 'https://roadmap.sh/cyber-security' },
        { label: 'OWASP Top 10', url: 'https://owasp.org/www-project-top-ten/' },
        { label: 'MITRE ATT&CK', url: 'https://attack.mitre.org/' },
        { label: 'FIRST: CVSS and EPSS', url: 'https://www.first.org/epss/' },
      ],
    },
    {
      stage: 'Stage 3: Practise legally (1 to 3 months)',
      goal: 'Try attacks in safe labs built for it, never on real sites.',
      steps: [
        'Do the free PortSwigger Web Security Academy labs, starting with SQL injection and XSS.',
        'Play beginner rooms on TryHackMe.',
        'Learn the Linux command line with the OverTheWire "Bandit" wargame.',
        'Run OWASP Juice Shop on your own computer and break it on purpose.',
      ],
      links: [
        { label: 'PortSwigger Web Security Academy', url: 'https://portswigger.net/web-security' },
        { label: 'TryHackMe', url: 'https://tryhackme.com/' },
        { label: 'OverTheWire wargames', url: 'https://overthewire.org/wargames/' },
        { label: 'OWASP Juice Shop', url: 'https://owasp.org/www-project-juice-shop/' },
      ],
    },
    {
      stage: 'Stage 4: Go further (ongoing)',
      goal: 'Turn it into a skill or a career.',
      steps: [
        'Pick a path: defending (blue team), attacking with permission (red team) or building secure software.',
        'Follow this dashboard daily and read one full write-up a week.',
        'Report flaws responsibly and look at CISA’s free training.',
      ],
      links: [
        { label: 'CISA training resources', url: 'https://www.cisa.gov/resources-tools/training' },
        { label: 'OWASP attacks catalogue', url: 'https://owasp.org/www-community/attacks/' },
      ],
    },
  ],
};
