/** Connects player actions to the model and passes state to the view. */
export class AppController {
  constructor({ model, view }) {
    this.model = model;
    this.view = view;
  }

  init() {
    const { model, view } = this;
    view.bindActions({
      moveCase: (offset) => {
        const { activeCase, catalog } = model.getState();
        const currentIndex = catalog.findIndex(({ id }) => id === activeCase?.id);
        const entry = catalog[currentIndex + offset];
        if (currentIndex >= 0 && entry) return model.selectPuzzle(entry.id);
      },
      openSolvedCase: async (id) => {
        await model.selectPuzzle(id);
        if (model.getState().activeCase?.id === id) view.openPuzzles();
      },
      askQuestion: (question) => model.askQuestion(question),
      getClue: () => model.nextClue(),
      submitTheory: (theory) => model.submitTheory(theory),
    });
    model.subscribe((state) => view.render(state));
    return model.init();
  }
}
