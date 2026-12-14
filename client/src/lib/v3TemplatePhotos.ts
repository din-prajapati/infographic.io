/** Only shipped property samples may carry into a new design without photo assignment. */
export function isBuiltInPropertySamplePhoto(slot: string | undefined, src: string | undefined): boolean {
  return !!slot?.startsWith('property.') && !!src?.startsWith('/template-assets/');
}
