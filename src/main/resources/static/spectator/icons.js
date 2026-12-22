const paths = {
    settings:
        'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h4m4 0h10 M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M11 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    sound: 'M3 9h4l5-5v16l-5-5H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
    mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6 M16 15l6-6',
    folder: 'M2 19V5h7l3 3h10v11z M2 11h20',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1 M12 17v.2',
    full: 'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
    plus: 'M4 12h16 M12 4v16',
    minus: 'M4 12h16',
    close: 'M5 5l14 14 M19 5L5 19',
    map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17',
    flag: 'M5 22V3h14l-4 5 4 5H5',
    graph: 'M3 3v18h18 M6 16l5-6 4 3 6-9',
    eye: 'M2 12Q12-4 22 12Q12 28 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    first: 'M5 5v14 M19 5L9 12l10 7z',
    next: 'M19 5v14 M5 5l10 7-10 7z',
    back: 'M7 3L3 7l4 4 M3 7h11a7 7 0 1 1-7 11',
    forward: 'M17 3l4 4-4 4 M21 7H10a7 7 0 1 0 7 11',
    reverse: 'M12 5l-10 7 10 7z M22 5l-10 7 10 7z',
    play: 'M6 4l13 8-13 8z',
    pause: 'M6 4h4v16H6z M14 4h4v16h-4z',
    food: 'M12 7c-9-5-12 6-5 13 3 2 4 0 5 0s3 2 5 0c7-7 4-18-5-13 M12 7q0-5 5-5',
    wood: 'M2 16l10-12a6 6 0 0 1 10 6L11 21 M11 17a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M10 13l8-8',
    gold: 'M2 18l3-6h14l3 6z M7 9l2-5h6l2 5z M12 12v6',
    stone: 'M2 17l3-9 10-5 7 10-4 6H5z M5 8l7 4 3-9 M12 12l6 7',
    pop: 'M15 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 21v-2a8 6 0 0 1 16 0v2z',
    civil: 'M5 20L16 5 M6 4Q17 0 22 14L13 8z M4 18l4 3',
    army: 'M4 3l4 1 12 16 M20 3l-4 1L4 20 M2 14l7 6 M22 14l-7 6',
    score: 'M6 3h12v5q0 7-6 7T6 8z M6 5H2q0 6 5 6 M18 5h4q0 6-5 6 M12 15v5 M7 21h10'
};
export function icon(name) {
    const fill = ['play', 'pause'].includes(name) ? 'currentColor' : 'none';
    return (
        '<svg viewBox="0 0 24 24" fill="' +
        fill +
        '" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
        paths[name] +
        '"/></svg>'
    );
}
