/** Story content: documents, objectives, items and scripted events. */
import type { GameItemDef, ObjectiveDef, StoryDoc } from './types';

export const DOCS: Record<string, StoryDoc> = {
  doc_letter: {
    id: 'doc_letter', title: 'Letter, postmarked 12 March',
    body:
      "Alex —\n\nI know we stopped talking, but I need you to know I was right about this place. St. Aldric's didn't close in '89. They kept a wing running. Doctor Vance signs the orders but he isn't the one writing them any more.\n\nThey call it Project ECHO. They don't cure people here, Alex. They copy what's left of them.\n\nIf I don't write again, come to the hospital. The east gate is still broken. Don't use the front doors unless the lights are on.\n\nMira",
    hint: "Mira's letter — the hospital's side gate is broken",
  },
  doc_nightshift: {
    id: 'doc_nightshift', title: 'Night Shift Log — 4 Nov',
    body:
      "22:10 — Main breaker tripped again. Ceramic fuse is missing from the box. Whoever keeps taking it, put it back.\n23:40 — Something moving in the west corridor. Not a rat.\n01:15 — Power out. We are running on the backup. Do NOT let the generator stop. The doors on sub-level one fail open without load.\n02:02 — I can hear it breathing in the vents. It knows the lights are out.",
    hint: 'The generator needs a ceramic fuse',
  },
  doc_code: {
    id: 'doc_code', title: 'Maintenance Slip — taped to a cabinet',
    body:
      "STAIRWELL KEYPAD — MAINTENANCE BYPASS\n\nNew code after the November refit: 3179\n\nDo not write it down. (Too late, apparently.)\n\n— Facilities",
    hint: 'Stairwell keypad code: 3179',
  },
  doc_surgery: {
    id: 'doc_surgery', title: 'Theatre Notes — Subject 06',
    body:
      "Subject 06 regained speech for 41 seconds. She asked for her brother by name.\n\nECHO mapping is capturing memories, not impulses. When the pattern is played back into a fresh subject, the memories persist. The body does not.\n\nWe are no longer treating patients. We are making copies of the dead.",
    hint: 'Subject 06 asked for her brother',
  },
  doc_patient06: {
    id: 'doc_patient06', title: 'Patient Diary — Room 101',
    body:
      "Day 9. They moved Mira to the second floor. They said she was 'responding well', which is what they say before somebody stops responding.\n\nDay 12. The man in the corridor has too many arms. I told the nurse. She wrote it down and smiled.\n\nDay 13. I heard Mira's voice behind the wall. She told me not to let it look at me.",
    hint: 'Mira was moved to the second floor',
  },
  doc_generator: {
    id: 'doc_generator', title: 'Generator Instructions',
    body:
      '1. Kill the load.\n2. Seating the ceramic fuse requires two hands — the holder is spring-loaded.\n3. Prime eight times, hold the choke, pull.\n4. If the lamps flicker orange, let it run. The building talks when it has power.',
    hint: 'Fit the fuse, then prime the generator',
  },
  doc_warning: {
    id: 'doc_warning', title: 'Notice — West Lobby',
    body:
      "STAFF ONLY BEYOND THIS POINT.\n\nAll stairwell doors are on the emergency circuit. Without mains power the keypads are dead. If the stairwell will not open, do not force it: the hinges are wired.\n\nMorgue access requires the pathology key. Pathology key is in Medical Records. Records key is with Security.",
    hint: 'Keypad needs power · Records → Morgue key',
  },
  doc_echo: {
    id: 'doc_echo', title: 'PROJECT ECHO — Abstract',
    body:
      'The ECHO array records the electromagnetic residue of a human consciousness and replays it into viable tissue.\n\nResults: the copies remember. They remember dying. They remember being watched.\n\nConclusion: consciousness does not take separation well. The copies come back hungry, and they come back angry.',
    hint: 'The copies remember dying',
  },
  doc_specimen: {
    id: 'doc_specimen', title: 'Specimen Catalogue',
    body:
      'SA-01 — non-viable, aggressive.\nSA-04 — "the Warden". Crawls. Does not sleep. Navigates by sound and by the reflection of the torch on wet floors.\nSA-07 — eleven attempts. Eleven failures. One survivor, unaccounted for.\n\nNote: the Warden refuses to cross the brass threshold on the second floor. Interesting. Or it is waiting.',
    hint: 'The Warden hunts by sound',
  },
  doc_research: {
    id: 'doc_research', title: "Dr. Vance's Desk Note",
    body:
      "If I am reading this, I have already been removed from the project.\n\nThey keep the isolation hall sealed. The keypad by the east corridor takes 4408. Do not go in without light — the old corridor maze has no ceiling above the walls and the echo array is still live.\n\nMira Renn is in the basement, in the cold room. I am sorry. I could not stop them, only delay them.\n\n— E. Vance",
    hint: 'Isolation hall keypad code: 4408',
  },
  doc_code2: {
    id: 'doc_code2', title: 'Torn Page — Isolation Stair',
    body:
      'The isolation stair door has its own circuit. Maintenance reset it to 8642 after the fire.\n\nWhatever you do, do not use the stair after dark. It does not echo in there. Sound goes in and nothing comes out, and that is how it finds you.',
    hint: 'Isolation stair keypad code: 8642',
  },
  doc_ward: {
    id: 'doc_ward', title: 'Ward B — Observation Log',
    body:
      "03:00 Bed 2 empty. Restraint cut from the inside.\n03:06 Bed 5 empty. Same.\n03:11 All beds empty. The ward is silent except for the ceiling.\n03:12 Something is walking on the ceiling. We are on the first floor.",
    hint: 'Something walks on the ceiling',
  },
  doc_tape1: {
    id: 'doc_tape1', title: 'Dictation Tape I — transcript',
    body:
      '"Test eleven. Subject is conscious, distressed. ECHO capture at 92 percent. The pattern is… it\'s screaming. That is not interference, that is the recording."\n\n— Dr. E. Vance, 14 Sept',
    hint: 'Evidence 1 of 3',
  },
  doc_isolation: {
    id: 'doc_isolation', title: 'Isolation Hall — Sign',
    body:
      'THE HALL IS NOT EMPTY.\n\nDo not follow echoes through the maze. If you hear your own footsteps ahead of you, stand still and turn off the torch.\n\nThe Warden cannot count, but it can wait.',
    hint: 'Stand still if you hear your own footsteps',
  },
  doc_tape2: {
    id: 'doc_tape2', title: 'Dictation Tape II — transcript',
    body:
      '"The copy opened its eyes and used her voice. It said my name. It said, \'You left me in the dark, Eli.\' We did not teach it that. It remembered the room."\n\n— Dr. E. Vance, 2 Oct',
    hint: 'Evidence 2 of 3',
  },
  doc_cells: {
    id: 'doc_cells', title: 'Cell Register',
    body:
      'Cell 1 — empty (door opened from inside)\nCell 2 — empty\nCell 3 — occupied. Subject refuses food, refuses light, refuses to stop counting.\nCell 3 count: one thousand, nine hundred and ninety-four.',
    hint: 'Cell 3 keeps counting',
  },
  doc_restricted: {
    id: 'doc_restricted', title: 'Restricted Lab — Final Order',
    body:
      'By order of the board, the ECHO array is to remain powered until all patterns are recovered.\n\nIn the event of a containment failure, staff are to proceed to the basement and exit through the service tunnel. The blast door requires the full evidence set and a master key — the board wants proof, even if none of us are alive to present it.',
    hint: 'Blast door: evidence + master key',
  },
  doc_secondary: {
    id: 'doc_secondary', title: 'Generator Control — Note',
    body:
      'This room only feeds the laboratory circuit. The main generator is on the ground floor, by the east corridor.\n\nThe valves in the basement control coolant. Turn all four counter-clockwise to bring the tunnel pressurisation down — otherwise the blast door will not cycle.',
    hint: 'Four valves in the basement open the tunnel',
  },
  doc_morgue: {
    id: 'doc_morgue', title: 'Pathology Log',
    body:
      'Drawer 3 is empty. It has been empty since November and nobody wants to be the one who says it out loud.\n\nThe master key is on the desk. Take it. If you are down here, you have already decided to leave.',
    hint: 'Master key is on the morgue desk',
  },
  doc_cold: {
    id: 'doc_cold', title: 'Cold Storage — Tape Label',
    body:
      'TAPE III — do not archive. Contents: final ECHO session, subject 06, 41 seconds of speech.\n\nNote clipped to the reel: "She asked for her brother. Play this to whoever comes looking."',
    hint: 'Evidence 3 of 3 — subject 06',
  },
  doc_experiment: {
    id: 'doc_experiment', title: 'Experiment Hall — Wall Scratching',
    body:
      'IT REMEMBERS THE DARK\nIT REMEMBERS THE DOOR\nIT REMEMBERS YOU\n\n(and beneath, in different handwriting)\n\nfour valves. all four. then run.',
    hint: 'Four valves, then run',
  },
  doc_tunnel: {
    id: 'doc_tunnel', title: 'Tunnel Junction — Override Panel',
    body:
      'BLAST DOOR OVERRIDE\n\nInsert the recovered evidence set (3 reels) and turn the master key.\n\nIf the door does not cycle, the coolant valves are still open. Do not stand in the doorway.',
    hint: 'Override terminal needs all three reels',
  },
};

export const ITEMS: Record<string, GameItemDef> = {
  key_brass: { id: 'key_brass', name: 'Brass Key', kind: 'key', description: 'Stamped "RECORDS — 2". Warm from someone’s pocket.' },
  key_morgue: { id: 'key_morgue', name: 'Morgue Key', kind: 'key', description: 'A long cold key with a paper tag: SUB-LEVEL 1.' },
  key_master: { id: 'key_master', name: 'Master Key', kind: 'key', description: 'Heavy, iron, and worn smooth. Opens the tunnel door.' },
  keycard: { id: 'keycard', name: 'Research Keycard', kind: 'key', description: 'Vance’s card. The photo has been scratched out.' },
  fuse_main: { id: 'fuse_main', name: 'Ceramic Fuse', kind: 'quest', description: 'A thumb-sized ceramic fuse. Still intact.' },
  tape_1: { id: 'tape_1', name: 'Dictation Tape I', kind: 'quest', description: 'A reel of magnetic tape, labelled in neat handwriting.' },
  tape_2: { id: 'tape_2', name: 'Dictation Tape II', kind: 'quest', description: 'The tape is warm. It should not be warm.' },
  tape_3: { id: 'tape_3', name: 'Dictation Tape III', kind: 'quest', description: 'Subject 06. Forty-one seconds of speech.' },
  battery: { id: 'battery', name: 'Battery Cell', kind: 'battery', description: 'A D-cell for the torch. Half full, maybe more.' },
  flashlight: { id: 'flashlight', name: 'Service Torch', kind: 'tool', description: 'A rubber torch. The lens is scratched but it works.' },
};

export const OBJECTIVES: Record<string, ObjectiveDef> = {
  find_entrance: { id: 'find_entrance', text: 'Enter St. Aldric’s Hospital', hint: 'The east gate is broken. Follow the path through the cemetery.' },
  find_reception: { id: 'find_reception', text: 'Search the reception atrium', hint: 'Look for anything Mira left behind.' },
  find_security: { id: 'find_security', text: 'Check the security office', hint: 'The door is through the atrium, east side.' },
  restore_power: { id: 'restore_power', text: 'Restore power to the building', hint: 'Find a ceramic fuse, then reach the backup generator.' },
  read_records: { id: 'read_records', text: 'Search Medical Records for the stairwell code', hint: 'The brass key from Security opens Records.' },
  unlock_stairs: { id: 'unlock_stairs', text: 'Open the stairwell with the keypad', hint: 'Use the code from the maintenance slip.' },
  search_first: { id: 'search_first', text: 'Search the research wing for Vance’s notes', hint: 'First floor: laboratory, office and records.' },
  find_keycard: { id: 'find_keycard', text: 'Find a keycard for the generator control room', hint: 'Vance’s office on the first floor.' },
  enter_isolation: { id: 'enter_isolation', text: 'Get into the isolation wing', hint: 'Second floor — the code is in Vance’s desk note.' },
  collect_tapes: { id: 'collect_tapes', text: 'Recover the three dictation tapes', hint: 'Records (1st floor), isolation hall (2nd), cold storage (basement).' },
  enter_basement: { id: 'enter_basement', text: 'Take the basement stairs down', hint: 'The morgue key opens the stairwell by the west lobby.' },
  open_valves: { id: 'open_valves', text: 'Open all four coolant valves', hint: 'They are scattered around the basement ring.' },
  escape: { id: 'escape', text: 'Use the override terminal and escape through the tunnel', hint: 'The blast door needs the evidence and the master key.' },
  ending: { id: 'ending', text: 'Get out', hint: '' },
};

/** scripted horror event definitions (used by the event manager) */
export interface HorrorEventDef {
  id: string;
  floor: -1 | 0 | 1 | 2;
  /** trigger when the player enters this room */
  room?: string;
  /** or when this flag becomes true */
  flag?: string;
  kind: 'footsteps' | 'slam' | 'flicker' | 'whisper' | 'shadow' | 'scream' | 'alarm' | 'breath' | 'apparition' | 'chase';
  text?: string;
  once?: boolean;
  cooldown?: number;
}

export const HORROR_EVENTS: HorrorEventDef[] = [
  { id: 'ev_atrium_whisper', floor: 0, room: 'atrium', kind: 'whisper', text: 'You hear your name from the empty reception desk.', once: true },
  { id: 'ev_ring_footsteps', floor: 0, room: 'ring_n_0', kind: 'footsteps', text: 'Footsteps ahead. Nothing there.', once: true },
  { id: 'ev_theatre_scream', floor: 0, room: 'theatre', kind: 'scream', text: 'A scream, cut short, from behind the theatre doors.', once: true },
  { id: 'ev_patient_shadow', floor: 0, room: 'patient101', kind: 'shadow', text: 'A shape crosses the window. The ward is empty.', once: true },
  { id: 'ev_power_alarm', floor: 0, flag: 'power_on', kind: 'alarm', text: 'Somewhere below, an alarm begins to pulse.', once: true },
  { id: 'ev_ward_breath', floor: 1, room: 'ward_a', kind: 'breath', text: 'Something breathes in time with you.', once: true },
  { id: 'ev_ward_chase', floor: 1, room: 'ward_b', kind: 'apparition', text: 'It is standing at the end of the ward. Then it is not.', once: true },
  { id: 'ev_lab_flicker', floor: 1, room: 'laboratory', kind: 'flicker', text: 'The lights stutter. The specimen jars are all facing you.', once: true },
  { id: 'ev_records_slam', floor: 1, room: 'records_f1', kind: 'slam', text: 'A cabinet slams shut behind you.', once: true },
  { id: 'ev_iso_whisper', floor: 2, room: 'isolation_hall', kind: 'whisper', text: 'The maze repeats your footsteps back, one second late.', once: true },
  { id: 'ev_iso_chase', floor: 2, room: 'isolation_hall', kind: 'chase', text: 'It knows where you are.', once: true },
  { id: 'ev_morgue_breath', floor: -1, room: 'morgue', kind: 'breath', text: 'Drawer three is open. It was closed a moment ago.', once: true },
  { id: 'ev_exp_scream', floor: -1, room: 'experiment_hall', kind: 'scream', text: 'The echo array plays a recording of your own voice.', once: true },
  { id: 'ev_tunnel_alarm', floor: -1, room: 'tunnel_hub', kind: 'alarm', text: 'The blast door hydraulics hiss. Almost.', once: true },
];

export const ENDING_TEXT = [
  'The tunnel spits you out under the mausoleum arch, into rain that has been falling since 1994.',
  'Behind you, the hospital settles. Somewhere under it, a copy of Mira Renn keeps counting to one thousand nine hundred and ninety-four.',
  'You have the tapes. You have the proof. You have her last forty-one seconds of speech.',
  'It is not enough. It is what she left you.',
];
