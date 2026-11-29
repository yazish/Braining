import { FirestorePuzzleApi } from './adapters/FirestorePuzzleApi.js';
import { FirestoreHybridJudge } from './adapters/FirestoreHybridJudge.js';
import { loadOnDeviceQuestionModel } from './adapters/FirebaseModels.js?v=6';
import { AppController } from './controller/AppController.js';
import { GameModel } from './model/GameModel.js?v=6';
import { LocalSolvedHistory } from './adapters/LocalSolvedHistory.js?v=5';
import { GameView } from './view/GameView.js';

async function bootstrap() {
  const repository = new FirestorePuzzleApi();
  const deviceModel = loadOnDeviceQuestionModel().catch(() => null);
  const judge = new FirestoreHybridJudge({ cloud: repository, deviceModel });
  const model = new GameModel({ repository, judge, solvedHistory: new LocalSolvedHistory(window) });
  const view = new GameView(document);
  await new AppController({ model, view }).init();
}

bootstrap();
