const ICONS: Record<string, string> = {
  Basilic: '🌿',
  Coriandre: '🍃',
  Thym: '🌾',
  Aneth: '🌱',
  'Radis Red Rambo': '🔴',
  'Radis Daikon': '⚪️',
  Pois: '🟢',
  'Pois BlueTooth': '🫛',
  Cresson: '💧',
  Moutarde: '🟡',
  Brocoli: '🥦',
  'Chou Rave': '🥬',
  Tournesol: '🌻',
};

export function plantIcon(name: string, category?: string): string {
  return ICONS[name] ?? (category === 'HERB' ? '🌿' : '🌱');
}
