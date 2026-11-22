import { Router } from 'express';
import {
  getFeedbackBoard,
  getFeedbackTicketDetail,
  postFeedback,
  postFeedbackMove,
  postFeedbackNote,
  postFeedbackResolve
} from '../controllers/feedbackController.js';

// Korisnicka podrska + HTML tabla (REQ-SW-636 / REQ-SW-639).
const feedbackRoutes = Router();
feedbackRoutes.get('/', getFeedbackBoard);
feedbackRoutes.post('/', postFeedback);
feedbackRoutes.get('/:status/:fileName', getFeedbackTicketDetail);
feedbackRoutes.post('/:status/:fileName/move', postFeedbackMove);
feedbackRoutes.post('/:status/:fileName/note', postFeedbackNote);
feedbackRoutes.post('/:status/:fileName/resolve', postFeedbackResolve);

export default feedbackRoutes;
