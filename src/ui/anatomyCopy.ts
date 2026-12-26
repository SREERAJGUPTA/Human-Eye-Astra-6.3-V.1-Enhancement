/**
 * Museum Anatomical Hierarchy & Interactive Component Metadata (`src/ui/anatomyCopy.ts`)
 *
 * Strictly follows Sections 07 & 20:
 * - Restrained 4-part museum editorial hierarchy:
 *   1. Structure name
 *   2. One-sentence intuitive explanation
 *   3. What it does & why its shape or material matters
 *   4. One meaningful direct interaction or observation
 * - Zero em-dashes or spaced en-dashes.
 */

import type { AnatomyPartId } from '../core/state.js';

export interface AnatomyPartCopy {
  readonly id: AnatomyPartId;
  readonly name: string;
  readonly shortSummary: string;
  readonly whatItDoes: string;
  readonly whyShapeMatters: string;
  readonly interactionPrompt: string;
  readonly keyMetrics: readonly { label: string; value: string }[];
  readonly assetKey: 'cornea' | 'irisRing' | 'ciliaryZonules' | 'lens' | 'retina' | 'choroid' | 'sclera' | 'opticNerve';
}

export const ANATOMY_PARTS: readonly AnatomyPartCopy[] = [
  {
    id: 'cornea',
    name: 'Cornea',
    shortSummary: 'A crystal-clear curved window that performs roughly two-thirds of the eye\'s focusing.',
    whatItDoes: 'Bends incoming light sharply inward before it ever reaches the pupil or internal lens.',
    whyShapeMatters: 'Its steep dome (7.8 mm front radius) meets external air (n = 1.000 to 1.376), creating a fixed +43 D to +48 D optical jump with zero blood vessels to scatter light.',
    interactionPrompt: 'Compare air, bare underwater vision, and a diving air mask below to watch corneal power collapse and recover.',
    keyMetrics: [
      { label: 'Schematic power', value: '+43.0 D (fixed)' },
      { label: 'Refractive index', value: 'n = 1.376' },
      { label: 'Anterior radius', value: '≈ 7.8 mm' },
    ],
    assetKey: 'cornea',
  },
  {
    id: 'iris',
    name: 'Iris and pupil',
    shortSummary: 'A pigmented muscular diaphragm framing an open pupil aperture that regulates light and blur.',
    whatItDoes: 'Expands in dim starlight to gather photons and constricts in bright daylight to shield the retina and sharpen depth of field.',
    whyShapeMatters: 'The pupil is a genuine open hole, not a black disc. Doubling its diameter admits four times the light energy while doubling any out-of-focus blur circle.',
    interactionPrompt: 'Slide virtual illumination below to constrict or dilate the pupil and measure light-gathering area.',
    keyMetrics: [
      { label: 'Diameter range', value: '2.0 to 7.0 mm' },
      { label: 'Area change', value: '3.1 to 38.5 mm² (12.2×)' },
      { label: 'Focal change', value: '0.0 D (aperture only)' },
    ],
    assetKey: 'irisRing',
  },
  {
    id: 'ciliary',
    name: 'Ciliary body and zonules',
    shortSummary: 'A muscular ring of radial suspensory fibres that tension and release the crystalline lens.',
    whatItDoes: 'Drives physiological accommodation through the Helmholtz mechanism while secreting clear aqueous humour.',
    whyShapeMatters: 'When the ring muscle relaxes, radial zonules pull taut to flatten the lens for distant views; when it contracts inward, zonules slacken so the elastic lens rounds up for reading.',
    interactionPrompt: 'Toggle between relaxed distance tension and contracted near effort to observe Helmholtz mechanics.',
    keyMetrics: [
      { label: 'Distant gaze', value: 'Muscle relaxed · zonules taut' },
      { label: 'Near reading', value: 'Muscle contracted · zonules slack' },
      { label: 'Attachment', value: 'Equatorial lens capsule' },
    ],
    assetKey: 'ciliaryZonules',
  },
  {
    id: 'lens',
    name: 'Crystalline lens',
    shortSummary: 'A flexible transparent structure that fine-tunes the eye\'s focus across near and far distances.',
    whatItDoes: 'Adds variable positive optical power on top of the fixed cornea so objects from infinity down to 25 cm focus crisply on the retina.',
    whyShapeMatters: 'Layered crystallin proteins create a smooth gradient refractive index with high elasticity in youth; gradual stiffening with age reduces near accommodation (presbyopia).',
    interactionPrompt: 'Move the virtual target closer below and observe how lens curvature and added optical power increase.',
    keyMetrics: [
      { label: 'Relaxed power', value: '+19.0 D (schematic)' },
      { label: '25 cm demand', value: '+5.58 D added power' },
      { label: 'Disassembly note', value: 'Axial separation is schematic' },
    ],
    assetKey: 'lens',
  },
  {
    id: 'retina',
    name: 'Retina',
    shortSummary: 'A delicate translucent neural lining that turns an inverted optical image into patterned nerve signals.',
    whatItDoes: 'Captures focused photons in roughly 120 million rods and 6 million cones, then pre-processes contrast and motion across bipolar and ganglion layers.',
    whyShapeMatters: 'Curved concentrically with the posterior globe, its central temporal foveola packs dense cones and zero rods for daylight detail, while peripheral zones prioritize dim-light rod sensitivity.',
    interactionPrompt: 'Step from this macro retinal cup into the circular posterior fundus or 4K microscopic photoreceptor tissue.',
    keyMetrics: [
      { label: 'Optical image', value: 'Real · inverted 180°' },
      { label: 'Central foveola', value: 'Cones only (0 rods)' },
      { label: 'Thickness', value: '≈ 0.2 to 0.3 mm' },
    ],
    assetKey: 'retina',
  },
  {
    id: 'choroid',
    name: 'Choroid',
    shortSummary: 'A dark, richly vascular coat tucked between the retina and sclera that nourishes receptors and absorbs stray light.',
    whatItDoes: 'Delivers the body\'s highest blood-flow rate per gram of tissue to metabolically hungry photoreceptors while acting as the black lining of a camera.',
    whyShapeMatters: 'Dense melanin pigment prevents unabsorbed light from bouncing back through the retina and washing out image contrast.',
    interactionPrompt: 'Notice how its deep melanin pigment gives the living pupil its dark velvet appearance from outside.',
    keyMetrics: [
      { label: 'Anatomical seat', value: 'External to retina · internal to sclera' },
      { label: 'Optical role', value: 'Internal stray-light absorber' },
      { label: 'Physiology', value: 'Outer retinal oxygen supply' },
    ],
    assetKey: 'choroid',
  },
  {
    id: 'sclera',
    name: 'Sclera',
    shortSummary: 'A tough, woven white collagen shell that holds the eye\'s precise focal length steady.',
    whatItDoes: 'Maintains the globe\'s spherical geometry under intraocular pressure and anchors the six extraocular muscles that aim your gaze.',
    whyShapeMatters: 'Even a 1 mm change in axial scleral length shifts focus by roughly 2.5 to 3.0 dioptres, producing axial myopia (too long) or axial hypermetropia (too short).',
    interactionPrompt: 'Jump to the Ray Diagram Studio to see how a small axial length difference shifts focus off the retina.',
    keyMetrics: [
      { label: 'Equatorial diameter', value: '≈ 24 mm' },
      { label: 'Anterior junction', value: 'Continuous with clear cornea' },
      { label: 'Posterior exit', value: 'Lamina cribrosa (nasal)' },
    ],
    assetKey: 'sclera',
  },
  {
    id: 'opticNerve',
    name: 'Optic nerve',
    shortSummary: 'A bundle of roughly one million ganglion axons carrying encoded visual signals from the eye to the brain.',
    whatItDoes: 'Gathers action potentials at the nasal optic disc and routes nasal retinal fibres across the optic chiasm toward the thalamus and visual cortex.',
    whyShapeMatters: 'Where axons pierce the posterior wall, there is zero room for rods or cones, creating a natural blind spot about 15° temporal to fixation in each eye.',
    interactionPrompt: 'Try the Vanishing Bead blind-spot experiment to experience your own optic disc directly.',
    keyMetrics: [
      { label: 'Exit location', value: '≈ 15° nasal to fovea' },
      { label: 'Photoreceptors at disc', value: '0 rods · 0 cones' },
      { label: 'Field consequence', value: 'Temporal physiological blind spot' },
    ],
    assetKey: 'opticNerve',
  },
];

export const ANATOMY_MAP: Record<AnatomyPartId, AnatomyPartCopy> = Object.fromEntries(
  ANATOMY_PARTS.map((p) => [p.id, p]),
) as Record<AnatomyPartId, AnatomyPartCopy>;

export const FUNDUS_LANDMARKS = [
  {
    id: 'disc',
    label: 'Optic disc (nasal)',
    xPct: 24,
    yPct: 40,
    note: 'Pale nasal exit where ganglion axons and central retinal vessels leave the eye. Contains zero rods or cones, producing the physiological blind spot.',
  },
  {
    id: 'macula',
    label: 'Macula & fovea',
    xPct: 70,
    yPct: 60,
    note: 'Darker avascular zone temporal to the disc. The central foveal pit packs dense L and M cones with zero rods for sharpest daylight acuity.',
  },
  {
    id: 'vessels',
    label: 'Vascular arcades',
    xPct: 52,
    yPct: 22,
    note: 'Arterioles and venules radiate from the nasal disc and arch gracefully around the macula so blood vessels never shadow central fixation.',
  },
] as const;
