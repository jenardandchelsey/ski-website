export const PROJECT_TYPES = ['Kitchen', 'Closet / wardrobe', 'Other IKEA system'];

export function readQuoteOptions(formData) {
  const selected = formData.get('projectType');
  const projectType = PROJECT_TYPES.includes(selected) ? selected : formData.get('isCloset') === 'Yes' ? 'Closet / wardrobe' : 'Kitchen';
  const inventoryService = formData.get('inventoryService') === 'Yes' ? 'Yes' : 'No';
  const eligible = projectType === 'Kitchen' && inventoryService === 'Yes';
  return {
    projectType,
    isCloset: projectType === 'Closet / wardrobe' ? 'Yes' : 'No',
    inventoryService,
    complimentaryClosetScanDesign: eligible ? (formData.get('complimentaryClosetScanDesign') === 'Yes' ? 'Yes' : 'No') : 'Not applicable',
  };
}

export function quoteOptionsError(formData) {
  // Continue accepting submissions from a form opened before this release.
  if (formData.get('quoteOptionsVersion') !== '2') return '';
  if (!PROJECT_TYPES.includes(formData.get('projectType'))) return 'Please select your project type.';
  if (!['Yes', 'No'].includes(formData.get('inventoryService'))) return 'Please choose whether you want SKI inventory services.';
  return '';
}
