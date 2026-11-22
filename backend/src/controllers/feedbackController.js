import { submitFeedback } from '../services/feedback/feedbackService.js';
import {
  appendFeedbackNote,
  getFeedbackTicket,
  listFeedbackBoard,
  moveFeedbackTicket,
  resolveFeedbackTicket
} from '../services/feedback/feedbackTicketService.js';

// POST /api/feedback — upis MD prijave (REQ-SW-636).
async function postFeedback(request, response) {
  try {
    response.status(201).json({ data: await submitFeedback(request.body) });
  } catch (error) {
    response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
  }
}

// GET /api/feedback — lista po statusu za HTML tablu (REQ-SW-639).
async function getFeedbackBoard(request, response) {
  try {
    response.status(200).json({ data: await listFeedbackBoard() });
  } catch (error) {
    response.status(error.statusCode ?? 500).json({ message: error.message, code: error.code });
  }
}

async function getFeedbackTicketDetail(request, response) {
  try {
    const ticket = await getFeedbackTicket(request.params.status, request.params.fileName);
    response.status(200).json({ data: ticket });
  } catch (error) {
    response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
  }
}

async function postFeedbackMove(request, response) {
  try {
    const ticket = await moveFeedbackTicket(request.params.status, request.params.fileName, request.body);
    response.status(200).json({ data: ticket });
  } catch (error) {
    response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
  }
}

async function postFeedbackNote(request, response) {
  try {
    const ticket = await appendFeedbackNote(request.params.status, request.params.fileName, request.body);
    response.status(200).json({ data: ticket });
  } catch (error) {
    response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
  }
}

async function postFeedbackResolve(request, response) {
  try {
    const ticket = await resolveFeedbackTicket(request.params.status, request.params.fileName, request.body);
    response.status(200).json({ data: ticket });
  } catch (error) {
    response.status(error.statusCode ?? 400).json({ message: error.message, code: error.code });
  }
}

export {
  getFeedbackBoard,
  getFeedbackTicketDetail,
  postFeedback,
  postFeedbackMove,
  postFeedbackNote,
  postFeedbackResolve
};
