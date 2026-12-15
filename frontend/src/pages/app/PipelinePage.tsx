import { PagePlaceholder } from '@/components/layout/PagePlaceholder'

export default function PipelinePage() {
  return <PagePlaceholder title="Pipeline Status" planned={['Artifact availability', 'Service health', 'Commands to regenerate outputs']} />
}
