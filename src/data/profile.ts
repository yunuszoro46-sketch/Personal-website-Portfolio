/** Everything the site says about Yunus. Facts live here and nowhere else. */

export interface Link { label: string; url: string }

export interface Project {
  id: string;
  name: string;
  tagline: string;
  result?: string;
  team: boolean;
  problem: string;
  built: string[];
  stack: string[];
  links: Link[];
  shot: string;
  shotAlt: string;
  /** Flat colour of the billboard and its panel. */
  color: string;
  ink: string;
}

export const profile = {
  name: 'Yunus Been Hashem',
  first: 'Yunus',
  role: 'Software engineer in training. AI and full-stack.',
  place: 'Dhaka, UTC+6',
  school: 'CSE undergraduate, University of Asia Pacific',
  availability: 'Open to internships, collaborations and hackathon teams',
  photo: 'shots/yunus.webp',
  photoAlt: 'Yunus in near darkness, face lit by green light, with four bright green streaks in the corner',
  motto: 'I always go back to zero, and start all over again.',
  about: [
    'I study Computer Science and Engineering at the University of Asia Pacific in Dhaka. I like software that solves a specific problem for specific people: event registration for a student club, generator schedules during load-shedding, flood forecasts and rescue coordination for Bangladesh.',
    'Most of what I have built started at a hackathon. The format suits me: a fixed deadline, a real brief, and a working demo at the end.',
    'One rule I try to keep: the core logic is deterministic and tested, and the AI adds value on top of it. It never holds the system up.',
    'I also love astronomy. That is why a black hole hangs over this city, traced with the real light-bending equations.',
  ],
  skills: [
    { group: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Java', 'C++'] },
    { group: 'Frontend', items: ['React', 'Next.js', 'Vite', 'Tailwind CSS'] },
    { group: 'Backend', items: ['Node.js', 'FastAPI', 'SQLite', 'MongoDB'] },
    { group: 'AI', items: ['XGBoost', 'Gemini API', 'OpenAI-compatible APIs'] },
    { group: 'Testing', items: ['Vitest', 'Playwright', 'node:test'] },
  ],
  learning: 'Data structures and algorithms in C++, core Java, system design.',
  awards: [
    { place: 'Champion', event: '9th DRMC International Tech Carnival 2026', detail: 'AI Web Development segment, with Smart Club Operations' },
    { place: 'Champion', event: 'UAP HackApex Intra Hackathon', detail: 'Team project, with StayOn' },
    { place: 'Rising Star', event: 'Mini Hackathon Contest, Dev Fusion, May 2026', detail: 'Team "The Beta Testers"' },
  ],
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/yunus-been-hashem-7632b3444/' },
    { label: 'GitHub', url: 'https://github.com/yunuszoro46-sketch' },
  ] as Link[],
  music: { title: 'Resonance', artist: 'HOME', url: 'https://midwestcollective.bandcamp.com/track/resonance' },
};

const gh = 'https://github.com/yunuszoro46-sketch/';

export const projects: Project[] = [
  {
    id: 'rokkha', name: 'Rokkha',
    tagline: 'A daily flood forecast for Bangladesh, and a way to send help when the water comes.',
    team: true,
    problem: 'Flood information in Bangladesh is scattered, and a warning alone does not send a boat. Rokkha joins the forecast to the rescue.',
    built: [
      'A daily chance of unusual flooding for 56 districts, from satellite flood maps, rain and river data',
      'Alerts from three separate signals, each showing its source and time',
      'An SOS form in Bangla or English that needs no account, and a rescue room where a person confirms every team',
      'Tested on years the model never learned from, with misses and false alarms published next to the hits',
    ],
    stack: ['Next.js', 'TypeScript', 'MapLibre GL', 'FastAPI', 'MongoDB', 'XGBoost'],
    links: [
      { label: 'Live site', url: 'https://rokkha-tawny.vercel.app' },
      { label: 'Source', url: gh + 'Rokkha' },
      { label: 'Demo video', url: 'https://rokkha-tawny.vercel.app/rokkha-demo.mp4' },
    ],
    shot: 'shots/rokkha.webp', shotAlt: 'Rokkha flood map of Bangladesh',
    color: '#1f5f8b', ink: '#f4ead6',
  },
  {
    id: 'club', name: 'Smart Club',
    tagline: 'Events, registrations and entry passes for student clubs, without Google Forms.',
    result: 'Champion, 9th DRMC International Tech Carnival 2026',
    team: false,
    problem: 'Clubs run their events across forms, spreadsheets and group chats. This puts the whole event in one place.',
    built: [
      'Event search and registration without an account',
      'An organizer console with a form builder, approvals, archiving and a live dashboard',
      'Deadlines, seat limits and duplicate checks enforced on the server',
      'QR entry passes that can be revoked',
    ],
    stack: ['React 19', 'Vite', 'Node.js', 'SQLite', 'JWT'],
    links: [
      { label: 'Live site', url: 'https://nineth-drmc-international-tech-carnival.onrender.com/' },
      { label: 'Source', url: gh + '9th-DRMC-International-Tech-Carnival-2026-' },
    ],
    shot: 'shots/club.webp', shotAlt: 'Smart Club Operations home page',
    color: '#c22f16', ink: '#f7ecd4',
  },
  {
    id: 'stayon', name: 'StayOn',
    tagline: 'Generator rosters that are proven optimal, with a reason for every shop left dark.',
    result: 'Champion, UAP HackApex Intra Hackathon',
    team: true,
    problem: 'One generator, a few litres of diesel, and twelve shops that want twice the power. Someone has to choose who stays on.',
    built: [
      'A solver that never overloads the generator, never exceeds the diesel budget and always keeps the pharmacy fridge running',
      'A reason with real numbers for every shop left dark',
      'When no roster can work, it says which rule fails and by how much',
      '39 automated tests, including a check against brute force on 300 random markets',
    ],
    stack: ['JavaScript', 'Node.js', 'node:test', 'Zero dependencies'],
    links: [
      { label: 'Live site', url: 'https://hackapex-intra-hackathon-6d7w.onrender.com/' },
      { label: 'Source', url: gh + 'HackApex-Intra-Hackathon' },
    ],
    shot: 'shots/stayon.webp', shotAlt: 'StayOn generator roster dashboard',
    color: '#efa91f', ink: '#1a1410',
  },
  {
    id: 'projectx', name: 'Project X',
    tagline: 'An autonomous drone fleet that flies medical orders around storms and blackouts.',
    result: 'Built for the Decode December Final Round',
    team: true,
    problem: '240 ticks, a fixed budget, and more urgent orders than the fleet can serve while the storms keep moving.',
    built: [
      'A plan, check, then fly controller that looks up to three trips ahead per drone',
      'Every trip is simulated for movement and battery before the drone takes off',
      'A combined score of 638.77 on the four public maps, up from 583.47, with no crashes',
      'Playable in the browser against our own bot',
    ],
    stack: ['Python', 'Large neighbourhood search', 'Pyodide'],
    links: [
      { label: 'Play it', url: 'https://yunuszoro46-sketch.github.io/project-X/' },
      { label: 'Source', url: gh + 'project-X' },
    ],
    shot: 'shots/projectx.webp', shotAlt: 'Project X browser game with drone fleet map',
    color: '#26694b', ink: '#f4ead6',
  },
  {
    id: 'teammate', name: 'TeamMate',
    tagline: 'A supervisor for AI coding agents. The human signs, the agent builds, TeamMate checks.',
    result: 'Built for HackOberfest Hack Day Dhaka',
    team: false,
    problem: 'Coding agents build fast and report success either way. TeamMate checks the report against the plan you signed.',
    built: [
      'Five fixed questions, a council of three AI critics and a live competitor search',
      'A human sign-off, then a build prompt compiled with acceptance tests',
      'Checks an agent’s report line by line and writes the fix-up prompt',
      'Runs in a mock mode without an API key',
    ],
    stack: ['Next.js', 'TypeScript', 'Gemini API', 'Vitest', 'Playwright'],
    links: [
      { label: 'Live site', url: 'https://hackoberfest-hack-day-dhaka-1.onrender.com/' },
      { label: 'Source', url: gh + 'HackOberfest-Hack-Day-Dhaka' },
    ],
    shot: 'shots/teammate.webp', shotAlt: 'TeamMate council of AI critics',
    color: '#2c3d4f', ink: '#f7ecd4',
  },
];

/** Billboard order for the tour: boulevard, memory, machine, underground, skyline. */
const card = (id: string) => { const p = projects.find((q) => q.id === id)!; return { id, name: p.name, color: p.color, ink: p.ink }; };
export const stops = [
  card('rokkha'), card('club'), card('stayon'),
  { id: 'about', name: 'About', color: '#e9dcc0', ink: '#15110f' },
  { id: 'skills', name: 'Skills', color: '#12161c', ink: '#f4ead6' },
  { id: 'wins', name: 'Wins', color: '#c8281c', ink: '#f7ecd4' },
  card('projectx'), card('teammate'),
  { id: 'contact', name: 'Contact', color: '#f0a01e', ink: '#15110f' },
];
