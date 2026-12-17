import urls from '../../lesson-urls.json';

const lessons: Record<string, { path: string }> = urls;

export function lessonUrl(concept: string, simulation?: string | null) {
    if (!simulation) return `/concepts/${concept}`;
    const key = `${concept}/${simulation}`;
    return lessons[key]?.path ?? `/concepts/${key}`;
}
