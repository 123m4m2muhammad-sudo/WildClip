import templateCreatorDesk from '../assets/images/template_creator_desk_1796711095680.jpg';
import templateFounderKeynote from '../assets/images/template_founder_keynote_1796711096248.jpg';
import templatePodcastHost from '../assets/images/template_podcast_host_1796711095773.jpg';
import type { CaptionPresetId, CaptionTemplateMeta } from '../types/aiclip.ts';

export const CAPTION_TEMPLATES: CaptionTemplateMeta[] = [
  {
    id: 'bold-pop',
    name: 'Wild Orange Pop',
    subtitle: 'High-impact uppercase kinetic captions with fiery Wild Orange active-word focus.',
    accentHex: '#FF6B1A',
    previewWords: ['STOP', 'SCROLLING', 'RIGHT', 'NOW'],
    activeWordIndex: 1,
    sampleCategory: 'Hook',
    sampleDurationSec: 28,
    previewImage: templatePodcastHost,
  },
  {
    id: 'violet-pulse',
    name: 'Forest Emerald',
    subtitle: 'Crisp studio weight with lush emerald highlight tailored for podcast clips.',
    accentHex: '#4ADE80',
    previewWords: ['THE', 'BIGGEST', 'GROWTH', 'LEVER'],
    activeWordIndex: 2,
    sampleCategory: 'Educational',
    sampleDurationSec: 34,
    previewImage: templateFounderKeynote,
  },
  {
    id: 'gold-impact',
    name: 'Acid Lime Pop',
    subtitle: 'High-contrast broadcast lettering with electric Acid Lime emphasis on key punchlines.',
    accentHex: '#B9F500',
    previewWords: ['NOBODY', 'TELLS', 'YOU', 'THIS'],
    activeWordIndex: 3,
    sampleCategory: 'Storytelling',
    sampleDurationSec: 42,
    previewImage: templateCreatorDesk,
  },
  {
    id: 'clean-glass',
    name: 'Clean Glass',
    subtitle: 'Subtle sentence-case lower-third captions with green highlight for explainers.',
    accentHex: '#22C55E',
    previewWords: ['Notice', 'how', 'retention', 'spikes'],
    activeWordIndex: 2,
    sampleCategory: 'Explanation',
    sampleDurationSec: 36,
    previewImage: '',
  },
];

export function getTemplateById(id: CaptionPresetId): CaptionTemplateMeta {
  return CAPTION_TEMPLATES.find((t) => t.id === id) ?? CAPTION_TEMPLATES[0];
}
