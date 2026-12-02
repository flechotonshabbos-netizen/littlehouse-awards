import type { Option } from '@/lib/types';

export function OptionLabel({ option }: { option: Option }) {
  return <>{option.label}{option.freeNameCollision && <> <small className="option-label-note">(opção livre)</small></>}</>;
}
