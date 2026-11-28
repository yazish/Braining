import { JsonPuzzleRepository } from './adapters/JsonPuzzleRepository.js';
import { LocalHybridJudge } from './adapters/LocalHybridJudge.js';
import { FirebaseHybridJudge } from './adapters/FirebaseHybridJudge.js?v=2';
import { loadFirebaseModels } from './adapters/FirebaseModels.js';
import { AppController } from './controller/AppController.js?v=3';
import { GameModel } from './model/GameModel.js?v=3';
import { LocalSolvedHistory } from './adapters/LocalSolvedHistory.js';
import { GameView } from './view/GameView.js?v=3';

async function bootstrap() {
  const repository = new JsonPuzzleRepository();
  const models = loadFirebaseModels().catch((error) => {
    console.warn('Firebase AI Logic could not initialize.', error.code || error.name);
    return null;
  });
  const judge = new FirebaseHybridJudge(models, new LocalHybridJudge());
  const solvedHistory = new LocalSolvedHistory(window);
  const model = new GameModel({ repository, judge, solvedHistory });
  const view = new GameView(document);
  const controller = new AppController({ model, view });
  await controller.init();
}

bootstrap();
