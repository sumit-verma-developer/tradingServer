import CustomApiError from './custom-api.js';
import { StatusCodes } from 'http-status-codes';

class UnauthenticatedError extends CustomApiError {
  constructor(message) {
    super(message, StatusCodes.UNAUTHORIZED);
  }
}
export default UnauthenticatedError;