import { JsonPuzzleRepository } from './adapters/JsonPuzzleRepository.js';
import { LocalHybridJudge } from './adapters/LocalHybridJudge.js';
import { FirebaseHybridJudge } from './adapters/FirebaseHybridJudge.js';
import { loadFirebaseModels } from './adapters/FirebaseModels.js';
import { CorkboardRenderer } from './adapters/CorkboardRenderer.js';
import { GameEngine } from './engine/GameEngine.js';
import { AppController } from './ui/AppController.js';

async function bootstrap() {
  let controller = null;

  const repository = new JsonPuzzleRepository();
  const models = loadFirebaseModels().catch((error) => {
    console.warn('Firebase AI Logic could not initialize.', error.code || error.name);
    return null;
  });
  const judge = new FirebaseHybridJudge(models, new LocalHybridJudge());
  const board = new CorkboardRenderer();

  const engine = new GameEngine({
    repository,
    judge,
    board,
    onEvent: (event) => controller?.handleEngineEvent(event),
  });

  controller = new AppController({ engine });
  controller.init();

  try {
    await engine.init();
  } catch (error) {
    controller.showLoadError('The cases could not be loaded. Reload the page to try again.');
    console.error('Unable to load cases.', error);
  }
}

bootstrap();
