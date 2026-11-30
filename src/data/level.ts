/**
 * THE FORGOTTEN WARD — level graph
 * -----------------------------------------------------------------------------
 * All coordinates are metres. +x is east, +z is south, -z is north (towards the
 * hospital's far wing). The player spawns outside the cemetery gate to the south
 * and walks north into the hospital.
 *
 * Building shell:      x ∈ [-20, 20] , z ∈ [-14, 14]
 * Ring corridors:      3 sixth-metre wide corridors hugging the shell
 * Central block:       x ∈ [-16.4, 16.4] , z ∈ [-10.4, 10.4]
 * Storeys:             basement -3.8 | ground 0 | first 3.8 | second 7.6
 *
 * Rooms never overlap; walls are generated from the union of room edges so
 * adjacent rooms share one single wall (no z-fighting, no doubled geometry).
 * `npm run validate:level` checks reachability with a flood fill and asserts
 * that every door sits on a real wall and every room has a way in.
 */
import type {
  FloorDef, FloorId, Rect, RoomDef, DoorDef, ThingDef, PropDef, NavLink,
} from './types';

export const FLOOR_Y = { [-1]: -3.8, 0: 0, 1: 3.8, 2: 7.6 } as Record<FloorId, number>;
export const FLOOR_NAMES = {
  [-1]: 'Basement — Morgue Level',
  0: 'Ground Floor — Reception',
  1: 'First Floor — Research Wing',
  2: 'Second Floor — Isolation',
} as Record<FloorId, string>;

export const BUILDING = { x0: -20, z0: -14, x1: 20, z1: 14, wallHeight: 3.3 };

const r = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x0, z0, x1, z1 });

/* -------------------------------------------------------------------------- */
/* rooms                                                                       */
/* -------------------------------------------------------------------------- */

/** ring corridors are shared by every storey */
function ringRooms(floor: FloorId): RoomDef[] {
  return [
    {
      id: `ring_n_${floor}`, name: 'North Corridor', floor, rect: r(-20, -14, 20, -10.4),
      type: 'corridor', ceiling: 3.0, lampSpacing: 5.2, lampIntensity: 6, lampColor: '#a9c8d8',
    },
    {
      id: `ring_s_${floor}`, name: 'South Corridor', floor, rect: r(-20, 10.4, 20, 14),
      type: 'corridor', ceiling: 3.0, lampSpacing: 5.2, lampIntensity: 6, lampColor: '#a9c8d8',
    },
    {
      id: `ring_w_${floor}`, name: 'West Corridor', floor, rect: r(-20, -10.4, -16.4, 10.4),
      type: 'corridor', ceiling: 3.0, lampSpacing: 4.8, lampIntensity: 5.5, lampColor: '#9fb9c6',
    },
    {
      id: `ring_e_${floor}`, name: 'East Corridor', floor, rect: r(16.4, -10.4, 20, 10.4),
      type: 'corridor', ceiling: 3.0, lampSpacing: 4.8, lampIntensity: 5.5, lampColor: '#9fb9c6',
    },
  ];
}

/** doors that stitch the four ring legs together at the building corners */
function ringGapDoors(floor: FloorId): DoorDef[] {
  const gap = (id: string, x: number, z: number, axis: 'x' | 'z'): DoorDef => ({
    id, floor, x, z, axis, width: 3.2, height: 3.0, kind: 'gap', startsOpen: true,
  });
  return [
    gap(`gap_nw_${floor}`, -18.2, -10.4, 'x'),
    gap(`gap_ne_${floor}`, 18.2, -10.4, 'x'),
    gap(`gap_sw_${floor}`, -18.2, 10.4, 'x'),
    gap(`gap_se_${floor}`, 18.2, 10.4, 'x'),
  ];
}

/* ------------------------------- GROUND FLOOR ----------------------------- */

const groundRooms: RoomDef[] = [
  ...ringRooms(0),
  {
    id: 'atrium', name: 'Reception Atrium', floor: 0, rect: r(-10, -4, 4, 10.4),
    type: 'hall', ceiling: 3.5, lampSpacing: 6, lampIntensity: 9, lampColor: '#b8c6c9',
    subtitle: 'St. Aldric\'s Hospital — Reception',
    fog: 0.75,
    avoid: [r(-8.1, -1.5, 2.1, 7.7)],
  },
  {
    id: 'theatre', name: 'Operating Theatre', floor: 0, rect: r(-10, -10.4, 0, -4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampColor: '#8fb0c4', lampIntensity: 4,
    dark: true,
  },
  {
    id: 'patient101', name: 'Patient Room 101', floor: 0, rect: r(0, -10.4, 10, -4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 3.5, dark: true,
  },
  {
    id: 'security', name: 'Security Office', floor: 0, rect: r(4, -4, 10, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5.5, lampIntensity: 4.5, dark: true,
  },
  {
    id: 'records_g', name: 'Medical Records', floor: 0, rect: r(10, -4, 16.4, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5.5, lampIntensity: 4.5, dark: true,
    safe: true,
  },
  {
    id: 'generator', name: 'Backup Generator Room', floor: 0, rect: r(10, -10.4, 16.4, -4),
    type: 'room', ceiling: 3.3, lampSpacing: 4.5, lampIntensity: 3, lampColor: '#c8a25a',
    dark: true,
  },
  {
    id: 'stair_g', name: 'Main Stairwell', floor: 0, rect: r(-16.4, -10.4, -10, -4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 3,
  },
  {
    id: 'entry_hall', name: 'West Lobby', floor: 0, rect: r(-16.4, -4, -10, 2),
    type: 'room', ceiling: 3.3, lampSpacing: 4, lampIntensity: 3.5, dark: true,
  },
  {
    id: 'stair_b', name: 'Basement Stairwell', floor: 0, rect: r(-16.4, 2, -10, 10.4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 2.5,
  },
];

const groundDoors: DoorDef[] = [
  ...ringGapDoors(0),
  // exterior entrance (double doors under the porch)
  { id: 'door_entrance', floor: 0, x: 0, z: 14, axis: 'x', width: 3.2, height: 2.6, kind: 'double', hinge: -1, swing: 1, label: 'Main Entrance' },
  { id: 'door_atrium_main', floor: 0, x: -2, z: 10.4, axis: 'x', width: 2.8, height: 2.4, kind: 'double', hinge: 1, swing: -1, label: 'Reception Doors' },
  { id: 'door_atrium_stairb', floor: 0, x: -10, z: 9.4, axis: 'z', width: 1.3, height: 2.3, hinge: 1, swing: 1 },
  { id: 'door_atrium_security', floor: 0, x: 4, z: 6.4, axis: 'z', width: 1.2, height: 2.3, hinge: -1, swing: 1, label: 'Security' },
  { id: 'door_atrium_theatre', floor: 0, x: -6, z: -4, axis: 'x', width: 1.5, height: 2.3, hinge: 1, swing: -1, label: 'Theatre' },
  { id: 'door_atrium_patient', floor: 0, x: 2, z: -4, axis: 'x', width: 1.2, height: 2.3, hinge: -1, swing: -1 },
  { id: 'door_theatre_north', floor: 0, x: -5, z: -10.4, axis: 'x', width: 1.5, height: 2.3, sealed: true, label: 'Boarded' },
  { id: 'door_patient_north', floor: 0, x: 6, z: -10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_patient_generator', floor: 0, x: 10, z: -7, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_security_records', floor: 0, x: 10, z: 6, axis: 'z', width: 1.2, height: 2.3, lockedBy: 'key_brass', label: 'Records' },
  { id: 'door_security_south', floor: 0, x: 7, z: 10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_records_south', floor: 0, x: 13, z: 10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_records_east', floor: 0, x: 16.4, z: 6, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_generator_north', floor: 0, x: 13, z: -10.4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_generator_east', floor: 0, x: 16.4, z: -7, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_entry_west', floor: 0, x: -16.4, z: -1, axis: 'z', width: 1.4, height: 2.3 },
  { id: 'door_entry_atrium', floor: 0, x: -10, z: -1, axis: 'z', width: 1.4, height: 2.3 },
  { id: 'door_stair_g', floor: 0, x: -14, z: -4, axis: 'x', width: 1.3, height: 2.3, lockedBy: 'code_stair', label: 'Stairwell' },
  { id: 'door_entry_stairb', floor: 0, x: -14, z: 2, axis: 'x', width: 1.3, height: 2.3, lockedBy: 'key_morgue', label: 'Basement Stairwell' },
  { id: 'door_emergency_exit', floor: 0, x: 20, z: 7, axis: 'z', width: 1.6, height: 2.3, kind: 'exit', sealed: true, label: 'Emergency Exit' },
];

const groundThings: ThingDef[] = [
  // --- entrance porch / exterior decoration lives on floor 0 too
  { id: 'th_porch_sign', kind: 'sign', floor: 0, x: 0, z: 14.35, y: 3.0, data: { text: "ST. ALDRIC'S HOSPITAL · EST. 1904" } },
  { id: 'th_door_lamp_l', kind: 'lightPole', floor: 0, x: -3.2, z: 15.2, y: 3.2, data: { color: '#ffcf8a', intensity: 3, flicker: true } },
  { id: 'th_door_lamp_r', kind: 'lightPole', floor: 0, x: 3.2, z: 15.2, y: 3.2, data: { color: '#ffcf8a', intensity: 3, flicker: true } },

  // --- atrium
  { id: 'th_reception_desk', kind: 'desk', floor: 0, x: -7.6, z: 7.4, rot: 0, collider: true },
  { id: 'th_atrium_chair', kind: 'chair', floor: 0, x: -8.4, z: 7.9, rot: 0.6 },
  { id: 'th_atrium_chair2', kind: 'chair', floor: 0, x: 1.6, z: 8.9, rot: -1.4 },
  { id: 'th_atrium_sign', kind: 'sign', floor: 0, x: -9.55, z: 1.0, y: 2.1, rot: Math.PI / 2, data: { text: 'No entry beyond this point' } },
  { id: 'th_atrium_blood', kind: 'blood', floor: 0, x: -1.4, z: 2.2, scale: 1.6 },
  { id: 'th_note_intro', kind: 'note', floor: 0, x: -7.2, z: 7.0, doc: 'doc_letter', y: 0.95 },

  // --- security
  { id: 'th_security_desk', kind: 'desk', floor: 0, x: 7.4, z: 3.6, rot: Math.PI / 2, collider: true },
  { id: 'th_security_locker', kind: 'locker', floor: 0, x: 9.3, z: -1.0, rot: -Math.PI / 2, collider: true },
  { id: 'th_security_shelf', kind: 'shelf', floor: 0, x: 5.0, z: 9.4, rot: 0, collider: true },
  { id: 'th_note_security', kind: 'note', floor: 0, x: 7.6, z: 3.3, doc: 'doc_nightshift', y: 0.95 },
  { id: 'th_key_brass', kind: 'key', floor: 0, x: 6.7, z: 3.9, y: 0.95, item: 'key_brass', data: { label: 'Brass Key' } },
  { id: 'th_batt_security', kind: 'battery', floor: 0, x: 9.3, z: -0.4, y: 1.1, item: 'battery' },
  { id: 'th_gen_fuse', kind: 'fuse', floor: 0, x: 7.8, z: 9.2, y: 1.05, item: 'fuse_main', data: { label: 'Ceramic Fuse' } },

  // --- records
  { id: 'th_records_cabinet', kind: 'cabinet', floor: 0, x: 12.4, z: 8.6, rot: 0, collider: true },
  { id: 'th_records_cabinet2', kind: 'cabinet', floor: 0, x: 14.9, z: 8.6, rot: 0, collider: true },
  { id: 'th_records_shelf', kind: 'shelf', floor: 0, x: 11.0, z: 1.0, rot: Math.PI / 2, collider: true },
  { id: 'th_note_records', kind: 'note', floor: 0, x: 12.5, z: 8.1, doc: 'doc_code', y: 1.05 },
  { id: 'th_key_morgue', kind: 'key', floor: 0, x: 14.9, z: 8.1, y: 1.05, item: 'key_morgue', data: { label: 'Morgue Key' } },
  { id: 'th_batt_records', kind: 'battery', floor: 0, x: 15.6, z: 2.2, y: 1.0, item: 'battery' },

  // --- generator
  { id: 'th_fusebox', kind: 'fuseBox', floor: 0, x: 15.6, z: -5.2, y: 1.5, rot: -Math.PI / 2 },
  { id: 'th_generator', kind: 'generator', floor: 0, x: 12.0, z: -7.6, rot: 0, collider: true },
  { id: 'th_generator_barrel', kind: 'barrel', floor: 0, x: 14.6, z: -9.4, collider: true },
  { id: 'th_generator_barrel2', kind: 'barrel', floor: 0, x: 15.4, z: -8.4, collider: true },
  { id: 'th_note_generator', kind: 'note', floor: 0, x: 15.0, z: -5.6, doc: 'doc_generator', y: 1.0 },

  // --- theatre
  { id: 'th_theatre_gurney', kind: 'gurney', floor: 0, x: -5.0, z: -7.2, rot: 0.1, collider: true },
  { id: 'th_theatre_sink', kind: 'sink', floor: 0, x: -9.4, z: -6.2, rot: Math.PI / 2, collider: true },
  { id: 'th_theatre_locker', kind: 'locker', floor: 0, x: -9.2, z: -9.6, rot: Math.PI / 2, collider: true },
  { id: 'th_theatre_blood', kind: 'blood', floor: 0, x: -4.4, z: -5.2, scale: 2.2 },
  { id: 'th_note_theatre', kind: 'note', floor: 0, x: -5.2, z: -6.5, doc: 'doc_surgery', y: 1.0 },
  { id: 'th_batt_theatre', kind: 'battery', floor: 0, x: -9.0, z: -9.0, y: 1.15, item: 'battery' },

  // --- patient 101
  { id: 'th_pat_bed', kind: 'gurney', floor: 0, x: 3.2, z: -8.2, rot: Math.PI / 2, collider: true },
  { id: 'th_pat_bed2', kind: 'gurney', floor: 0, x: 7.2, z: -8.2, rot: Math.PI / 2, collider: true },
  { id: 'th_pat_chair', kind: 'chair', floor: 0, x: 8.6, z: -5.0, rot: -2.0 },
  { id: 'th_note_patient', kind: 'note', floor: 0, x: 3.4, z: -6.6, doc: 'doc_patient06', y: 0.95 },
  { id: 'th_graffiti_patient', kind: 'graffiti', floor: 0, x: 1.0, z: -10.15, y: 1.7, rot: 0, data: { text: 'IT STILL HEARS YOU' } },
  { id: 'th_batt_patient', kind: 'battery', floor: 0, x: 8.8, z: -9.4, y: 1.0, item: 'battery' },

  // --- west lobby / entry
  { id: 'th_entry_chair', kind: 'chair', floor: 0, x: -15.4, z: -3.0, rot: 2.0 },
  { id: 'th_note_entry', kind: 'note', floor: 0, x: -15.2, z: 1.2, doc: 'doc_warning', y: 1.0 },
  { id: 'th_stair_keypad', kind: 'keypad', floor: 0, x: -12.2, z: -3.72, y: 1.35, rot: 0, data: { code: '3179', opens: 'code_stair', label: 'Stairwell Keypad' } },
];

const groundProps: PropDef[] = [
  { asset: 'corridor_1', x: -3.0, y: 0, z: 3.1, rot: 0, scale: 0.5, floor: 0 },
];

/* -------------------------------- FIRST FLOOR ----------------------------- */

const firstRooms: RoomDef[] = [
  ...ringRooms(1),
  {
    id: 'stair_g_1', name: 'Main Stairwell', floor: 1, rect: r(-16.4, -10.4, -10, -4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 2.5,
  },
  {
    id: 'laboratory', name: 'Laboratory', floor: 1, rect: r(-16.4, -4, 0, 3.6),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 4.5, lampColor: '#a8d8e8', dark: true,
    subtitle: 'Laboratory B — Project ECHO',
  },
  {
    id: 'research_office', name: 'Research Office', floor: 1, rect: r(-16.4, 3.6, 0, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 3.5, dark: true, safe: true,
  },
  {
    id: 'lab_main', name: 'Research Hall', floor: 1, rect: r(0, -4, 10, 10.4),
    type: 'hall', ceiling: 3.3, lampSpacing: 5.5, lampIntensity: 4, dark: true,
  },
  {
    id: 'ward_a', name: 'Ward A', floor: 1, rect: r(-10, -10.4, 0, -4),
    type: 'ward', ceiling: 3.3, lampSpacing: 5, lampIntensity: 3, dark: true,
  },
  {
    id: 'ward_b', name: 'Ward B', floor: 1, rect: r(0, -10.4, 10, -4),
    type: 'ward', ceiling: 3.3, lampSpacing: 5, lampIntensity: 3, dark: true,
  },
  {
    id: 'stair_e_1', name: 'East Stairwell', floor: 1, rect: r(10, -10.4, 16.4, -4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 2.5,
  },
  {
    id: 'records_f1', name: 'Records Room', floor: 1, rect: r(10, -4, 16.4, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5.5, lampIntensity: 3.5, dark: true, safe: true,
  },
];

const firstDoors: DoorDef[] = [
  ...ringGapDoors(1),
  { id: 'door_stair_g_1_s', floor: 1, x: -14, z: -4, axis: 'x', width: 1.3, height: 2.3, lockedBy: 'code_stair' },
  { id: 'door_lab_w', floor: 1, x: -16.4, z: 0, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_lab_office', floor: 1, x: -8, z: 3.6, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_lab_e', floor: 1, x: 0, z: 0, axis: 'z', width: 1.5, height: 2.3 },
  { id: 'door_office_south', floor: 1, x: -8, z: 10.4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_office_labmain', floor: 1, x: 0, z: 7, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_labmain_south', floor: 1, x: 5, z: 10.4, axis: 'x', width: 1.6, height: 2.3 },
  { id: 'door_labmain_ward_b', floor: 1, x: 5, z: -4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_labmain_records', floor: 1, x: 10, z: 6, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_ward_n', floor: 1, x: -5, z: -10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_wardb_n', floor: 1, x: 5, z: -10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_ward_a_lab', floor: 1, x: -5, z: -4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_stair_e_1_w', floor: 1, x: 10, z: -7, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_stair_e_1_n', floor: 1, x: 13, z: -10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_stair_e_1_e', floor: 1, x: 16.4, z: -7, axis: 'z', width: 1.2, height: 2.3, lockedBy: 'code_research', label: 'Isolation Stair' },
  { id: 'door_records_f1_n', floor: 1, x: 13, z: -4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_records_f1_s', floor: 1, x: 13, z: 10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_records_f1_e', floor: 1, x: 16.4, z: 6, axis: 'z', width: 1.2, height: 2.3 },
];

const firstThings: ThingDef[] = [
  { id: 'th1_lab_table', kind: 'desk', floor: 1, x: -12.4, z: -1.4, rot: 0, collider: true },
  { id: 'th1_lab_table2', kind: 'desk', floor: 1, x: -20 + 4.4, z: -2.2, rot: Math.PI / 2, collider: true },
  { id: 'th1_lab_shelf_a', kind: 'shelf', floor: 1, x: -15.9, z: 2.6, rot: Math.PI / 2, collider: true },
  { id: 'th1_lab_shelf_b', kind: 'shelf', floor: 1, x: -15.9, z: 0.6, rot: Math.PI / 2, collider: true },
  { id: 'th1_note_echo', kind: 'note', floor: 1, x: -12.4, z: -1.0, doc: 'doc_echo', y: 0.95 },
  { id: 'th1_note_specimen', kind: 'note', floor: 1, x: -15.2, z: 1.8, doc: 'doc_specimen', y: 1.6 },
  { id: 'th1_batt_lab', kind: 'battery', floor: 1, x: -9.4, z: 2.6, y: 1.0, item: 'battery' },
  { id: 'th1_corpse_lab', kind: 'corpse', floor: 1, x: -14.0, z: -3.0, rot: 1.2 },

  { id: 'th1_office_desk', kind: 'desk', floor: 1, x: -12.2, z: 8.2, rot: 0, collider: true },
  { id: 'th1_office_chair', kind: 'chair', floor: 1, x: -12.2, z: 7.2, rot: Math.PI },
  { id: 'th1_office_cab', kind: 'cabinet', floor: 1, x: -3.4, z: 9.4, rot: 0, collider: true },
  { id: 'th1_note_research', kind: 'note', floor: 1, x: -12.2, z: 8.5, doc: 'doc_research', y: 0.95 },
  { id: 'th1_note_code2', kind: 'note', floor: 1, x: -15.4, z: 4.6, doc: 'doc_code2', y: 1.2 },
  { id: 'th1_keycard', kind: 'key', floor: 1, x: -3.4, z: 9.0, y: 1.05, item: 'keycard', data: { label: 'Research Keycard' } },
  { id: 'th1_stair_keypad', kind: 'keypad', floor: 1, x: 9.25, z: -6.2, y: 1.35, rot: -Math.PI / 2, data: { code: '8642', opens: 'code_research', label: 'Isolation Stair Keypad' } },

  { id: 'th1_hall_shelf', kind: 'shelf', floor: 1, x: 9.4, z: 2.0, rot: -Math.PI / 2, collider: true },
  { id: 'th1_hall_chair', kind: 'chair', floor: 1, x: 1.6, z: 6.2, rot: 1.0 },
  { id: 'th1_graffiti_hall', kind: 'graffiti', floor: 1, x: 0.15, z: 4.0, y: 1.8, rot: Math.PI / 2, data: { text: 'NO ONE LEAVES' } },
  { id: 'th1_batt_hall', kind: 'battery', floor: 1, x: 9.0, z: 6.6, y: 1.0, item: 'battery' },

  { id: 'th1_ward_a_bed', kind: 'gurney', floor: 1, x: -7.4, z: -6.6, rot: Math.PI / 2, collider: true },
  { id: 'th1_ward_a_bed2', kind: 'gurney', floor: 1, x: -4.4, z: -8.4, rot: Math.PI / 2, collider: true },
  { id: 'th1_ward_b_bed', kind: 'gurney', floor: 1, x: 2.8, z: -6.6, rot: Math.PI / 2, collider: true },
  { id: 'th1_ward_b_bed2', kind: 'gurney', floor: 1, x: 6.8, z: -6.6, rot: Math.PI / 2, collider: true },
  { id: 'th1_note_ward', kind: 'note', floor: 1, x: 6.8, z: -5.4, doc: 'doc_ward', y: 0.95 },
  { id: 'th1_batt_ward', kind: 'battery', floor: 1, x: -4.4, z: -9.6, y: 1.0, item: 'battery' },
  { id: 'th1_blood_ward', kind: 'blood', floor: 1, x: 8.2, z: -8.8, scale: 2.6 },

  { id: 'th1_records_shelf', kind: 'shelf', floor: 1, x: 11.2, z: 3.0, rot: Math.PI / 2, collider: true },
  { id: 'th1_records_shelf2', kind: 'shelf', floor: 1, x: 11.2, z: 6.4, rot: Math.PI / 2, collider: true },
  { id: 'th1_records_cab', kind: 'cabinet', floor: 1, x: 15.2, z: 9.0, rot: 0, collider: true },
  { id: 'th1_note_tape', kind: 'note', floor: 1, x: 15.2, z: 8.5, doc: 'doc_tape1', y: 1.05 },
  { id: 'th1_tape1', kind: 'tape', floor: 1, x: 12.2, z: 8.8, y: 1.05, item: 'tape_1', data: { label: 'Dictation Tape I' } },
  { id: 'th1_creature_suit', kind: 'creature', floor: 1, x: -8.6, z: 6.4, rot: 2.5, collider: true, data: { asset: 'zombie_in_suit', height: 1.75 } },
  { id: 'th1_batt_records', kind: 'battery', floor: 1, x: 11.0, z: 9.4, y: 1.0, item: 'battery' },
];

/* ------------------------------- SECOND FLOOR ----------------------------- */

const secondRooms: RoomDef[] = [
  ...ringRooms(2),
  {
    id: 'stair_e_2', name: 'East Stairwell', floor: 2, rect: r(10, -10.4, 16.4, -4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 2.5,
  },
  {
    id: 'isolation_hall', name: 'Isolation Hall', floor: 2, rect: r(-10, -10.4, 10, 10.4),
    type: 'hall', ceiling: 3.4, lampSpacing: 6, lampIntensity: 3.2, dark: true,
    subtitle: 'Isolation Wing — Restricted', fog: 1.25,
    avoid: [r(-8.8, -8.4, 8.8, 8.4)],
  },
  {
    id: 'gen_control', name: 'Generator Control', floor: 2, rect: r(-16.4, -10.4, -10, -4),
    type: 'room', ceiling: 3.3, lampSpacing: 4.5, lampIntensity: 3.5, lampColor: '#c8a25a', dark: true,
  },
  {
    id: 'iso_ward_a', name: 'Isolation Cells', floor: 2, rect: r(-16.4, -4, -10, 10.4),
    type: 'ward', ceiling: 3.3, lampSpacing: 5, lampIntensity: 2.6, dark: true,
  },
  {
    id: 'restricted_lab', name: 'Restricted Laboratory', floor: 2, rect: r(10, -4, 16.4, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 4, lampColor: '#9fe0d0', dark: true,
  },
];

const secondDoors: DoorDef[] = [
  ...ringGapDoors(2),
  { id: 'door_iso_hall_w', floor: 2, x: -10, z: 0, axis: 'z', width: 1.6, height: 2.4 },
  { id: 'door_iso_hall_n', floor: 2, x: 0, z: -10.4, axis: 'x', width: 1.6, height: 2.4 },
  { id: 'door_iso_hall_s', floor: 2, x: 0, z: 10.4, axis: 'x', width: 1.6, height: 2.4 },
  { id: 'door_iso_hall_e', floor: 2, x: 10, z: 0, axis: 'z', width: 1.6, height: 2.4 },
  { id: 'door_gen_control_w', floor: 2, x: -16.4, z: -7, axis: 'z', width: 1.3, height: 2.3, lockedBy: 'keycard', label: 'Generator Control' },
  { id: 'door_gen_control_s', floor: 2, x: -13, z: -4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_gen_control_iso', floor: 2, x: -10, z: -7, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_iso_ward_w', floor: 2, x: -16.4, z: 3, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_iso_ward_iso', floor: 2, x: -10, z: 6, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_stair_e_2_n', floor: 2, x: 13, z: -10.4, axis: 'x', width: 1.2, height: 2.3, sealed: true },
  { id: 'door_restricted_n', floor: 2, x: 13, z: -4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_restricted_e', floor: 2, x: 16.4, z: 4, axis: 'z', width: 1.2, height: 2.3 },
  { id: 'door_restricted_s', floor: 2, x: 13, z: 10.4, axis: 'x', width: 1.2, height: 2.3 },
  { id: 'door_restricted_iso', floor: 2, x: 10, z: 6, axis: 'z', width: 1.2, height: 2.3, lockedBy: 'code_lab', label: 'Isolation Hall' },
];

const secondThings: ThingDef[] = [
  { id: 'th2_iso_note', kind: 'note', floor: 2, x: -8.8, z: -9.4, doc: 'doc_isolation', y: 1.1 },
  { id: 'th2_iso_graffiti', kind: 'graffiti', floor: 2, x: -9.85, z: 6.2, y: 1.8, rot: Math.PI / 2, data: { text: 'IT WEARS OUR FACES' } },
  { id: 'th2_iso_batt', kind: 'battery', floor: 2, x: 8.6, z: -8.8, y: 1.0, item: 'battery' },
  { id: 'th2_iso_corpse', kind: 'corpse', floor: 2, x: 7.4, z: 8.2, rot: -0.7 },
  { id: 'th2_tape2', kind: 'tape', floor: 2, x: 4.0, z: 8.6, y: 1.0, item: 'tape_2', data: { label: 'Dictation Tape II' } },
  { id: 'th2_note_tape2', kind: 'note', floor: 2, x: 4.0, z: 8.1, doc: 'doc_tape2', y: 1.0 },

  { id: 'th2_gen_console', kind: 'generator', floor: 2, x: -14.6, z: -8.4, rot: 0, collider: true },
  { id: 'th2_gen_fusebox', kind: 'fuseBox', floor: 2, x: -13.6, z: -10.2, y: 1.5, rot: 0 },
  { id: 'th2_note_gen', kind: 'note', floor: 2, x: -15.2, z: -5.0, doc: 'doc_secondary', y: 1.0 },
  { id: 'th2_batt_gen', kind: 'battery', floor: 2, x: -11.0, z: -9.4, y: 1.0, item: 'battery' },

  { id: 'th2_cell_bed', kind: 'gurney', floor: 2, x: -14.6, z: -1.0, rot: Math.PI / 2, collider: true },
  { id: 'th2_cell_bed2', kind: 'gurney', floor: 2, x: -14.6, z: 4.6, rot: Math.PI / 2, collider: true },
  { id: 'th2_cell_bed3', kind: 'gurney', floor: 2, x: -14.6, z: 8.4, rot: Math.PI / 2, collider: true },
  { id: 'th2_note_cells', kind: 'note', floor: 2, x: -11.4, z: 2.2, doc: 'doc_cells', y: 1.1 },
  { id: 'th2_batt_cells', kind: 'battery', floor: 2, x: -15.6, z: 6.6, y: 1.0, item: 'battery' },

  { id: 'th2_restricted_table', kind: 'desk', floor: 2, x: 13.2, z: 2.0, rot: 0, collider: true },
  { id: 'th2_restricted_shelf', kind: 'shelf', floor: 2, x: 15.9, z: 8.2, rot: -Math.PI / 2, collider: true },
  { id: 'th2_restricted_console', kind: 'terminal', floor: 2, x: 12.0, z: 9.4, rot: 0, collider: true, data: { label: 'ECHO Terminal' } },
  { id: 'th2_note_restricted', kind: 'note', floor: 2, x: 13.2, z: 2.4, doc: 'doc_restricted', y: 0.95 },
  { id: 'th2_tape3', kind: 'tape', floor: 2, x: 15.0, z: 0.4, y: 1.05, item: 'tape_3', data: { label: 'Dictation Tape III' } },
  { id: 'th2_keypad_lab', kind: 'keypad', floor: 2, x: 10.35, z: 5.4, y: 1.35, rot: -Math.PI / 2, data: { code: '4408', opens: 'code_lab', label: 'Isolation Hall Keypad' } },
  { id: 'th2_creature_patient', kind: 'creature', floor: 2, x: -13.2, z: 3.4, rot: 1.7, collider: true, data: { asset: 'patient_zombie', height: 1.72 } },
  { id: 'th2_creature_spider', kind: 'creature', floor: 2, x: 14.3, z: 6.6, y: 2.35, rot: -1.1, data: { asset: 'spider', height: 0.75 } },
  { id: 'th2_batt_restricted', kind: 'battery', floor: 2, x: 11.0, z: 5.4, y: 1.0, item: 'battery' },
];

const secondProps: PropDef[] = [
  { asset: 'corridor_4', x: 0, y: 0, z: 0, rot: Math.PI / 2, scale: 1.58, floor: 2 },
];

/* --------------------------------- BASEMENT ------------------------------- */

const basementRooms: RoomDef[] = [
  ...ringRooms(-1),
  {
    id: 'stair_b_1', name: 'Basement Stairwell', floor: -1, rect: r(-16.4, 2, -10, 10.4),
    type: 'stair', ceiling: 3.3, dark: true, lampIntensity: 2,
  },
  {
    id: 'morgue', name: 'Morgue', floor: -1, rect: r(-16.4, -10.4, -10, 2),
    type: 'room', ceiling: 3.3, lampSpacing: 4.5, lampIntensity: 3, lampColor: '#8fb4c8', dark: true,
    subtitle: 'Pathology — Sub-Level 1', fog: 1.3,
  },
  {
    id: 'experiment_hall', name: 'Experiment Hall', floor: -1, rect: r(-10, -10.4, 4, 10.4),
    type: 'hall', ceiling: 3.6, lampSpacing: 6.5, lampIntensity: 2.6, lampColor: '#c05050', dark: true,
    fog: 1.4,
  },
  {
    id: 'cold_storage', name: 'Cold Storage', floor: -1, rect: r(4, -10.4, 16.4, -4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 2.4, lampColor: '#7fd4e0', dark: true,
  },
  {
    id: 'tunnel_hub', name: 'Tunnel Junction', floor: -1, rect: r(4, -4, 16.4, 10.4),
    type: 'room', ceiling: 3.3, lampSpacing: 5, lampIntensity: 2.6, lampColor: '#c8a25a', dark: true,
  },
  {
    id: 'escape_tunnel', name: 'Escape Tunnel', floor: -1, rect: r(-3, 14, 3, 40),
    type: 'tunnel', ceiling: 2.9, lampSpacing: 6, lampIntensity: 2, lampColor: '#c88a5a', dark: true,
    fog: 1.4,
  },
];

const basementDoors: DoorDef[] = [
  ...ringGapDoors(-1),
  { id: 'door_b_morgue', floor: -1, x: -10, z: -4, axis: 'z', width: 1.3, height: 2.3, lockedBy: 'key_morgue', label: 'Morgue' },
  { id: 'door_b_morgue_w', floor: -1, x: -16.4, z: -4, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_b_morgue_n', floor: -1, x: -13, z: -10.4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_b_experiment_n', floor: -1, x: -3, z: -10.4, axis: 'x', width: 1.5, height: 2.4 },
  { id: 'door_b_experiment_s', floor: -1, x: -3, z: 10.4, axis: 'x', width: 1.5, height: 2.4 },
  { id: 'door_b_experiment_w', floor: -1, x: -10, z: 4, axis: 'z', width: 1.4, height: 2.3 },
  { id: 'door_b_experiment_cold', floor: -1, x: 4, z: -7, axis: 'z', width: 1.4, height: 2.3 },
  { id: 'door_b_cold_tunnel', floor: -1, x: 4, z: 0, axis: 'z', width: 1.4, height: 2.3 },
  { id: 'door_b_cold_n', floor: -1, x: 10, z: -10.4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_b_tunnel_e', floor: -1, x: 16.4, z: 4, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_b_tunnel_s', floor: -1, x: 10, z: 10.4, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_b_stair_w', floor: -1, x: -16.4, z: 6, axis: 'z', width: 1.3, height: 2.3 },
  { id: 'door_b_stair_n', floor: -1, x: -13, z: 2, axis: 'x', width: 1.3, height: 2.3 },
  { id: 'door_b_escape_bulkhead', floor: -1, x: 0, z: 14, axis: 'x', width: 2.2, height: 2.4, kind: 'exit', lockedBy: 'evidence_complete', label: 'Blast Door' },
  { id: 'door_b_escape_hatch', floor: -1, x: 0, z: 40, axis: 'x', width: 2.4, height: 2.4, kind: 'gate', startsOpen: true },
];

const basementThings: ThingDef[] = [
  { id: 'thb_morgue_drawer1', kind: 'cabinet', floor: -1, x: -15.8, z: -8.0, rot: Math.PI / 2, collider: true },
  { id: 'thb_morgue_drawer2', kind: 'cabinet', floor: -1, x: -15.8, z: -5.6, rot: Math.PI / 2, collider: true },
  { id: 'thb_morgue_drawer3', kind: 'cabinet', floor: -1, x: -15.8, z: -3.2, rot: Math.PI / 2, collider: true },
  { id: 'thb_morgue_table', kind: 'desk', floor: -1, x: -12.6, z: -8.6, rot: 0, collider: true },
  { id: 'thb_morgue_sink', kind: 'sink', floor: -1, x: -10.6, z: -9.6, rot: Math.PI / 2, collider: true },
  { id: 'thb_morgue_blood', kind: 'blood', floor: -1, x: -12.0, z: -3.4, scale: 3.0 },
  { id: 'thb_note_morgue', kind: 'note', floor: -1, x: -12.6, z: -8.2, doc: 'doc_morgue', y: 1.0 },
  { id: 'thb_key_master', kind: 'key', floor: -1, x: -12.6, z: -9.0, y: 1.0, item: 'key_master', data: { label: 'Master Key' } },
  { id: 'thb_batt_morgue', kind: 'battery', floor: -1, x: -15.6, z: -1.4, y: 1.0, item: 'battery' },
  { id: 'thb_corpse_morgue', kind: 'corpse', floor: -1, x: -14.2, z: 0.2, rot: 0.4 },

  { id: 'thb_valve1', kind: 'valve', floor: -1, x: -9.6, z: -9.4, y: 1.2, rot: Math.PI / 2, data: { valve: 1 } },
  { id: 'thb_valve2', kind: 'valve', floor: -1, x: -9.6, z: 9.4, y: 1.2, rot: Math.PI / 2, data: { valve: 2 } },
  { id: 'thb_valve3', kind: 'valve', floor: -1, x: 3.6, z: 9.4, y: 1.2, rot: -Math.PI / 2, data: { valve: 3 } },
  { id: 'thb_experiment_console', kind: 'generator', floor: -1, x: -6.0, z: -9.2, rot: 0, collider: true },
  { id: 'thb_note_experiment', kind: 'note', floor: -1, x: -3.4, z: -4.6, doc: 'doc_experiment', y: 1.0 },
  { id: 'thb_blood_experiment', kind: 'blood', floor: -1, x: -3.0, z: 3.0, scale: 3.4 },
  { id: 'thb_batt_experiment', kind: 'battery', floor: -1, x: 2.6, z: -2.0, y: 1.0, item: 'battery' },
  { id: 'thb_gurney_experiment', kind: 'gurney', floor: -1, x: -1.0, z: 7.6, rot: 0.6, collider: true },

  { id: 'thb_cold_shelf', kind: 'shelf', floor: -1, x: 5.4, z: -8.6, rot: Math.PI / 2, collider: true },
  { id: 'thb_cold_cab', kind: 'cabinet', floor: -1, x: 15.6, z: -5.2, rot: -Math.PI / 2, collider: true },
  { id: 'thb_cold_barrel', kind: 'barrel', floor: -1, x: 8.2, z: -5.4, collider: true },
  { id: 'thb_note_cold', kind: 'note', floor: -1, x: 15.0, z: -5.6, doc: 'doc_cold', y: 1.0 },
  { id: 'thb_batt_cold', kind: 'battery', floor: -1, x: 5.2, z: -9.6, y: 1.0, item: 'battery' },

  { id: 'thb_tunnel_terminal', kind: 'terminal', floor: -1, x: 15.2, z: 8.0, rot: -Math.PI / 2, collider: true, data: { label: 'Blast Door Override' } },
  { id: 'thb_tunnel_valve4', kind: 'valve', floor: -1, x: 4.4, z: 5.0, y: 1.2, rot: Math.PI / 2, data: { valve: 4, door: 'evidence_complete' } },
  { id: 'thb_note_tunnel', kind: 'note', floor: -1, x: 12.4, z: 5.4, doc: 'doc_tunnel', y: 1.0 },
  { id: 'thb_creature_subject', kind: 'creature', floor: -1, x: -6.4, z: 5.6, rot: -0.7, collider: true, data: { asset: 'demon_creature', height: 2.15 } },
  { id: 'thb_creature_cold', kind: 'creature', floor: -1, x: 13.4, z: -8.6, rot: 0.9, data: { asset: 'crawler', height: 1.3, lying: true } },
  { id: 'thb_crate_tunnel', kind: 'crate', floor: -1, x: 6.0, z: 8.4, collider: true },
  { id: 'thb_batt_tunnel', kind: 'battery', floor: -1, x: 15.4, z: 1.0, y: 1.0, item: 'battery' },
  { id: 'thb_escape_light', kind: 'lightPole', floor: -1, x: 0, z: 30.0, y: 2.2, data: { color: '#ff6a3a', intensity: 2.4, flicker: true } },
  { id: 'thb_escape_light2', kind: 'lightPole', floor: -1, x: 0, z: 20.0, y: 2.2, data: { color: '#c88a5a', intensity: 2, flicker: true } },
];

/* ---------------------------------- STAIRS -------------------------------- */
/**
 * Switchback staircases. The 3D steps, the floor/ceiling holes of the rooms
 * above and below, and the AI nav links are all derived from this table so the
 * geometry can never drift out of sync with the navigation graph.
 */
export interface StairDef {
  id: string;
  room: string;
  floor: FloorId;
  laneA: [number, number];
  laneB: [number, number];
  zEntry: number;
  zFar: number;
  baseY: number;
  rise: number;
  upperRoom: string;
}

export const STAIRS: StairDef[] = [
  { id: 'stair_main', room: 'stair_g', floor: 0, laneA: [-15.9, -13.5], laneB: [-12.7, -10.3], zEntry: -5.2, zFar: -9.6, baseY: 0, rise: 3.8, upperRoom: 'stair_g_1' },
  { id: 'stair_east', room: 'stair_e_1', floor: 1, laneA: [10.7, 13.1], laneB: [13.7, 16.1], zEntry: -5.2, zFar: -9.6, baseY: 3.8, rise: 3.8, upperRoom: 'stair_e_2' },
  { id: 'stair_base', room: 'stair_b', floor: 0, laneA: [-15.9, -13.5], laneB: [-12.7, -10.3], zEntry: 3.4, zFar: 7.8, baseY: 0, rise: -3.8, upperRoom: 'stair_b_1' },
];

/** rect used to punch the floor / ceiling hole above or below a stair */
export function stairHole(s: StairDef): Rect {
  const x0 = Math.min(s.laneA[0], s.laneB[0]) - 0.35;
  const x1 = Math.max(s.laneA[1], s.laneB[1]) + 0.35;
  const lo = Math.min(s.zEntry, s.zFar);
  const hi = Math.max(s.zEntry, s.zFar);
  return { x0, z0: lo - 0.3, x1, z1: hi + 0.3 };
}

/** walk points for the AI from the stair base to the floor above */
export function stairPoints(s: StairDef) {
  const aMid = (s.laneA[0] + s.laneA[1]) / 2;
  const bMid = (s.laneB[0] + s.laneB[1]) / 2;
  const half = s.baseY + s.rise / 2;
  const top = s.baseY + s.rise;
  return [
    { x: aMid, y: s.baseY, z: s.zEntry },
    { x: aMid, y: s.baseY + s.rise * 0.25, z: s.zEntry + (s.zFar - s.zEntry) * 0.25 },
    { x: aMid, y: half, z: s.zFar },
    { x: bMid, y: half, z: s.zFar },
    { x: bMid, y: half + s.rise * 0.25, z: s.zEntry + (s.zFar - s.zEntry) * 0.25 },
    { x: bMid, y: top, z: s.zEntry },
  ];
}

/* ---------------------------------- LINKS --------------------------------- */

const stairLinks: NavLink[] = STAIRS.flatMap((st) => {
  const pts = stairPoints(st);
  const up: NavLink = {
    id: `link_${st.id}_up`, from: st.room, to: st.upperRoom,
    fromFloor: st.floor, toFloor: st.floor == -1 ? -1 : ((st.floor + 1) as FloorId),
    points: pts,
  };
  const down: NavLink = { ...up, id: `link_${st.id}_down`, from: st.upperRoom, to: st.room, fromFloor: up.toFloor, toFloor: st.floor, points: [...pts].reverse() };
  return [up, down];
});

const tunnelLink: NavLink = {
  id: 'link_escape_tunnel', from: 'tunnel_hub', to: 'escape_tunnel', fromFloor: -1, toFloor: -1,
  points: [{ x: 0, y: -3.8, z: 12.6 }, { x: 0, y: -3.8, z: 14.4 }, { x: 0, y: -3.8, z: 20 }, { x: 0, y: -3.8, z: 30 }, { x: 0, y: -3.8, z: 39 }],
};

/* ---------------------------------- FLOORS -------------------------------- */

export const FLOORS: FloorDef[] = [
  {
    id: 0, name: FLOOR_NAMES[0], y: 0,
    rooms: [
      ...groundRooms,
      // the cemetery is part of the ground-floor world
      { id: 'cemetery', name: 'Cemetery', floor: 0, rect: r(-45, 14.6, 45, 78), type: 'outside', ceiling: 24, dark: false, fog: 0.55 },
    ],
    doors: groundDoors, things: groundThings, props: groundProps, links: stairLinks.filter((l) => l.fromFloor === 0 || l.toFloor === 0),
    ambience: 'interior', fog: 1,
  },
  {
    id: 1, name: FLOOR_NAMES[1], y: 3.8,
    rooms: firstRooms, doors: firstDoors, things: firstThings, props: [], links: stairLinks.filter((l) => l.fromFloor === 1 || l.toFloor === 1),
    ambience: 'lab', fog: 1.05,
  },
  {
    id: 2, name: FLOOR_NAMES[2], y: 7.6,
    rooms: secondRooms, doors: secondDoors, things: secondThings, props: secondProps,
    links: stairLinks.filter((l) => l.fromFloor === 2 || l.toFloor === 2), ambience: 'ward', fog: 1.15,
  },
  {
    id: -1, name: FLOOR_NAMES[-1], y: -3.8,
    rooms: basementRooms, doors: basementDoors, things: basementThings, props: [],
    links: [...stairLinks.filter((l) => l.fromFloor === -1 || l.toFloor === -1), tunnelLink], ambience: 'basement', fog: 1.35,
  },
];

export const SPAWN = { x: 0, y: 0, z: 70.5, yaw: 0 };

/** ordered patrol circuit for the Warden (room ids per floor) */
export const PATROL_ROUTE: { floor: FloorId; room: string }[] = [
  { floor: 0, room: 'ring_n_0' }, { floor: 0, room: 'ring_e_0' }, { floor: 0, room: 'ring_s_0' },
  { floor: 0, room: 'ring_w_0' }, { floor: 1, room: 'lab_main' }, { floor: 1, room: 'ring_n_1' },
  { floor: 2, room: 'isolation_hall' }, { floor: 1, room: 'ward_a' }, { floor: 1, room: 'ward_b' },
];

export const ENEMY_SPAWNS = {
  first: { floor: 1 as FloorId, x: 6.0, z: -7.4 },
  second: { floor: 2 as FloorId, x: 6.0, z: 3.0 },
  basement: { floor: -1 as FloorId, x: -2.0, z: 4.0 },
};

export function floorOf(id: FloorId): FloorDef {
  const f = FLOORS.find((x) => x.id === id);
  if (!f) throw new Error(`Unknown floor ${id}`);
  return f;
}

export function roomById(id: string): RoomDef | undefined {
  for (const f of FLOORS) for (const room of f.rooms) if (room.id === id) return room;
  return undefined;
}

export function doorById(id: string): DoorDef | undefined {
  for (const f of FLOORS) for (const d of f.doors) if (d.id === id) return d;
  return undefined;
}

export const ALL_DOORS: DoorDef[] = FLOORS.flatMap((f) => f.doors);
export const ALL_THINGS: ThingDef[] = FLOORS.flatMap((f) => f.things);
