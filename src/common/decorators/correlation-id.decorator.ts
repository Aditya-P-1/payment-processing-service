import { createParamDecorator } from '@nestjs/common';
import { RequestContext } from '../context/request-context';

export const CorrelationId = createParamDecorator(() =>
  RequestContext.getCorrelationId(),
);
