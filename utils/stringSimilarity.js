// Zeroveyl - String Similarity Utilities

// Calculate Levenshtein edit distance
export function levenshteinDistance(first, second) {

    if (
        typeof first !== "string" ||
        typeof second !== "string"
    ) {
        throw new TypeError("Both inputs must be strings.");
    }

    const a = Array.from(first.toLowerCase());
    const b = Array.from(second.toLowerCase());

    let previous = Array.from(
        { length: b.length + 1 },
        (_, index) => index
    );

    for (let i = 1; i <= a.length; i++) {

        const current = [i];

        for (let j = 1; j <= b.length; j++) {

            const cost = a[i - 1] === b[j - 1]
                ? 0
                : 1;

            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + cost
            );
        }

        previous = current;
    }

    return previous[b.length];
}

// Calculate normalized string similarity
export function calculateSimilarity(first, second) {

    return editMetrics(first, second).similarity;
}

export function editMetrics(first, second) {
    const distance = levenshteinDistance(first, second);

    const maxLength = Math.max(
        Array.from(first.toLowerCase()).length,
        Array.from(second.toLowerCase()).length
    );

    return { distance, similarity: maxLength === 0 ? 1 : 1 - distance / maxLength };
}

// Detect adjacent character transposition
export function isAdjacentTransposition(first, second) {

    if (
        typeof first !== "string" ||
        typeof second !== "string"
    ) {
        return false;
    }

    const a = Array.from(first.toLowerCase());
    const b = Array.from(second.toLowerCase());

    if (a.length !== b.length) {
        return false;
    }

    const differences = [];

    for (let i = 0; i < a.length; i++) {

        if (a[i] !== b[i]) {
            differences.push(i);
        }

        if (differences.length > 2) {
            return false;
        }
    }

    if (differences.length !== 2) {
        return false;
    }

    const [firstIndex, secondIndex] = differences;

    return (
        secondIndex === firstIndex + 1 &&
        a[firstIndex] === b[secondIndex] &&
        a[secondIndex] === b[firstIndex]
    );
}