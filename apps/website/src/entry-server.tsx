import {
  QueryClient,
  dehydrate,
  type DehydratedState,
} from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { App } from './App';

export function render(url: string, dehydratedState?: DehydratedState | null) {
  const queryClient = new QueryClient();
  const html = renderToString(
    <StaticRouter location={url}>
      <App queryClient={queryClient} dehydratedState={dehydratedState} />
    </StaticRouter>,
  );
  return { html, state: dehydrate(queryClient) };
}
