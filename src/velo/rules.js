// The rules and the jokes about phones. Plain numbers and strings, like src/citrus/rules.js, which it adds to.
import { pick } from '../citrus/rules.js';
export * from '../citrus/rules.js';

export const FIND_MY = 75; // seconds from the first phone to the owner seeing where it is
export const REACH = 2.7;
export const GRAB_SPEED = 1.5;
export const NICKED = 80;

const PHONES = [
  ['a Pear 17 Pro', 210], ['a Pear 12 with a cracked screen', 60], ['a folding phone that no longer folds', 45],
  ['a work phone, 214 unread', 80], ['a phone in a card-wallet case', 120], ['a phone at 2%', 90],
  ['a Pear 17 Pro Max Ultra', 260], ['a phone mid-podcast', 110],
];
export const phone = n => { const [name, value] = pick(PHONES, n); return { name, value }; };

const VICTIM = {
  call: ['They are still talking into their hand.', '“Sorry, you’re breaking up.”', '“Can I call you back? Actually, no.”', '“Let’s circle back on that.”'],
  phone: ['They keep scrolling. There is nothing there.', 'Screen time is down 100% this week.', 'They look up and see London. It is lovely.', 'Their bus was due in two minutes. Now nobody knows.'],
};
export const victim = (hold, n) => pick(VICTIM[hold] || VICTIM.phone, n);

const FENCES = ['Vape & Phone Repair', 'Candy Kingdom of London', 'Luggage, Vapes, Unlocking', 'Totally Legit Mobile', 'Souvenirs & SIMs'];
export const fence = (street, n) => `${pick(FENCES, n)}, ${street}`;

const CLOSED = ['There was no CCTV, apart from all the CCTV.', 'The phone is showing on a map. That is not evidence.', 'The victim has been sent a leaflet.', 'An officer will be in touch within 40 working days.'];
export const caseClosed = n => ({ title: 'Case closed', text: pick(CLOSED, n), note: `Crime reference ${String(100000 + Math.abs(Math.floor(n * 7919)) % 900000)}` });

/** Find My has worked it out: what is in the bag is worth parts. */
export const bricked = bag => bag.map(p => ({ ...p, value: 5, bricked: true }));
export const worth = bag => bag.reduce((sum, p) => sum + p.value, 0);

/** How fast the police follow, metres a second. More phones, more interest. */
export const policeSpeed = heat => Math.min(14, 9 + heat);

/** The owner, on foot: seconds of patting pockets, then of running, and how fast. A flat Citrus is slower than this. */
export const OWNER = { pat: 1.9, run: 9, speed: 5.2, catch: 1.3 };
export const SHOUT = {
  pat: ['Where’s my…', 'Hello? Hello?', 'Hang on.', 'Is that my…'],
  run: ['OI!', 'My boarding pass is on that!', 'I haven’t backed that up!', 'I’m on a CALL!', 'That’s my work phone! Actually, keep it.', 'My steps! You’re taking my steps!'],
  done: ['I’m telling the group chat. Oh.', 'Has anyone got the time?', 'Does anyone know a phone number? Any number?', 'I’ll just read a book, then.', 'What did I do before?'],
};
export const TAKEN_BACK = ['They said sorry as they did it.', 'They have gone straight back to their emails.', 'You were outrun by somebody in office shoes.'];

export const LOADING = [
  'Finding a bike with a working bell',
  'Your ride is important to us',
  'By reading this you accept the terms',
  'Laying bikes gently across the pavement',
  'Your unlock fee covers the unlocking only',
  'Consulting the council, then not',
  'Charging the batteries, and you',
];
