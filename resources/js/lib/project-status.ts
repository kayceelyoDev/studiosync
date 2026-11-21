const GENERATING_STATUSES = new Set([
    'pending',
    'generating_html',
    'reviewing_html',
    'in_progress',
]);

export function isProjectGenerating(status?: string | null): boolean {
    return Boolean(status && GENERATING_STATUSES.has(status));
}

export function isProjectGenerationFailed(status?: string | null): boolean {
    return status === 'failed';
}

export function getGenerationStageText(status?: string | null): string {
    switch (status) {
        case 'pending':
            return 'Queued — Drafting AI prompt...';
        case 'generating_html':
            return 'Generating website layout & sections...';
        case 'reviewing_html':
            return 'Reviewing & assembling website...';
        case 'in_progress':
            return 'Generation in progress...';
        default:
            return 'Generating website...';
    }
}
