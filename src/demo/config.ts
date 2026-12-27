/** Settings and rules of two invented people, written like the file of a user. */
export const DEMO_CONFIG = {
  version: 3,
  people: [
    { letter: 'A', name: 'Alice', accountNames: ['Alice Black'] },
    { letter: 'B', name: 'Billie', accountNames: ['Billie White'] },
  ],
  both: '2',
  categories: ['Groceries', 'Eating out', 'Home', 'Transport', 'Culture', 'Health', 'Gifts', 'Salary'],
  incomeCategories: { always: ['Salary'], onlyPositive: ['Gifts'] },
  nameCleaning: { keepAfter: [], remove: ['SPA'] },
  rules: [
    { name: 'Market 24', category: 'Groceries', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', text: 'market 24' }] },
    { name: 'Bar Turin', category: 'Eating out', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', text: 'bar turin' }] },
    { name: 'Rent', category: 'Home', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', in: 'anywhere', text: 'monthly rent' }] },
    { name: 'Bright Light', category: 'Home', owner: '2', exclude: false, recognizedBy: [{ match: 'contains', text: 'bright light' }] },
    { name: 'City Bus', category: 'Transport', owner: null, exclude: false, recognizedBy: [{ match: 'contains', text: 'city bus' }] },
    { name: 'Shop Online', category: null, owner: null, exclude: false, recognizedBy: [{ match: 'contains', text: 'shop online' }] },
    { name: 'Tempo Studio', category: 'Salary', owner: 'A', exclude: false, recognizedBy: [{ match: 'contains', text: 'tempo studio' }] },
    { name: 'Blue Door Theatre', category: 'Salary', owner: 'B', exclude: false, recognizedBy: [{ match: 'contains', text: 'blue door theatre' }] },
  ],
}
