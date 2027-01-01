import { IconName, shapes } from './icons';

export const Icon = ({ name }: { name: IconName }) =>
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" dangerouslySetInnerHTML={{ __html: shapes[name] }} />;
