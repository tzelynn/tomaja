export type FruitShape = 'round' | 'cherry' | 'pear' | 'oblong' | 'flat';

/** The fruit silhouette for a variety id; unknown ids are round. */
export function varietyShape(id: string): FruitShape {
  if (id === 'yellow-pear') return 'pear';
  if (id === 'roma' || id === 'san-marzano') return 'oblong';
  if (id === 'beefsteak' || id === 'brandywine') return 'flat';
  if (id === 'cherry' || id === 'sungold') return 'cherry';
  return 'round';
}
