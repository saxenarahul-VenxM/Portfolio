/* Avatars for the comment and testimonial cards. Rahul picks one by name in the "Avatar" column of the sheet.
   avatarSvg(name) gives its drawing; an empty or unknown name gives the plain grey one. */
(function () {
  function path(d, fill) { return '<path d="' + d + '" fill="' + fill + '"/>'; }
  function dot(x, y, r, fill) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>'; }

  var INK = '#1B1512';
  var CAP = 'M15.5 20Q14.5 9.5 24 9.5 33.5 9.5 32.5 20 30 14.5 24 14.5 18 14.5 15.5 20Z'; // hair around the forehead
  var BEARD = 'M15.8 20.5Q15.5 32.5 24 33 32.5 32.5 32.2 20.5 31 25 27.5 23.8 24 22.8 20.5 23.8 17 25 15.8 20.5Z';

  // bg, skin and top are colours; back is drawn behind the head, front over it; mouth is the smile's colour.
  var PEOPLE = {
    'short hair': { bg: '#DCE6F5', skin: '#E0AC85', top: '#2C4468',
      front: path('M15.3 20Q13.5 8.5 24 8.5 34.5 8.5 32.7 20 31.5 15.5 28.5 13.5 22 16.5 18 14 16 16.5 15.3 20Z', '#2B1D16') },
    'long hair': { bg: '#FBE3D3', skin: '#C98A62', top: '#B45309',
      back: path('M12.5 38Q11 8 24 8 37 8 35.5 38Z', '#2A1A14'),
      front: path('M15.6 20.5Q15.5 10 24 10 32.5 10 32.4 20.5 28.5 17.5 25.5 12.5 21.5 18 15.6 20.5Z', '#2A1A14') },
    'beard': { bg: '#D8EBDF', skin: '#D29A72', top: '#2F6B4F', front: path(BEARD, '#3A261B') + path(CAP, '#3A261B'), mouth: '#fff' },
    'bun': { bg: '#EDE4F6', skin: '#F0C6A4', top: '#6B5B95', back: dot(24, 7, 4.8, '#6A3F24'), front: path(CAP, '#6A3F24') },
    'curly hair': { bg: '#FBEBC8', skin: '#8A5A3C', top: '#C2703D',
      back: [[15.5, 18.5, 4.5], [17, 12.5, 5], [22, 8.5, 5], [28, 9, 5], [32, 13.5, 5], [32.8, 19, 4.2]].map(function (c) { return dot(c[0], c[1], c[2], '#1C1310'); }).join(''),
      front: path(CAP, '#1C1310') },
    'glasses': { bg: '#CFE8EE', skin: '#E8B892', top: '#1F6F82',
      back: path('M13 29.5Q11 8 24 8 37 8 35 29.5 24 33 13 29.5Z', '#1F1A24'),
      front: path('M15.6 19Q15.5 10 24 10 32.5 10 32.4 19 28 16.8 24 16.8 20 16.8 15.6 19Z', '#1F1A24') +
        '<g fill="none" stroke="' + INK + '" stroke-width=".9"><circle cx="20.5" cy="20.5" r="2.9"/><circle cx="27.5" cy="20.5" r="2.9"/><path d="M23.4 20.5H24.6"/></g>' },
    'turban': { bg: '#E3E8EF', skin: '#C68B5F', top: '#334155', mouth: '#fff',
      front: path(BEARD, '#241812') + path('M14 18Q11.5 6 24 5.5 36.5 6 34 18 29.5 13 24 12.5 18.5 13 14 18Z', '#C2521B') +
        '<path d="M15 14Q21 7.5 31 8M14.5 16.5Q22 10 33 11.5" fill="none" stroke="#963C10"/>' },
    'headscarf': { bg: '#F8DDE2', skin: '#DDA57C', top: '#7A3B52',
      back: path('M13 21Q12 7.5 24 7.5 36 7.5 35 21 36.5 32 35 39H13Q11.5 32 13 21Z', '#A8516E'),
      front: path('M15.2 21Q15 9.5 24 9.5 33 9.5 32.8 21 31 13.5 24 13.5 17 13.5 15.2 21Z', '#A8516E') +
        path('M15.3 23.5Q17 31 24 31 31 31 32.7 23.5L35.5 39H12.5Z', '#A8516E') }
  };

  function person(p) {
    return '<rect width="48" height="48" fill="' + p.bg + '"/>' + (p.back || '') +
      path('M7 48Q7 36 19.5 34L24 37.5 28.5 34Q41 36 41 48Z', p.top) +
      path('M20.5 27H27.5V34.5L24 37.5 20.5 34.5Z', p.skin) + '<ellipse cx="24" cy="21" rx="8.3" ry="9.8" fill="' + p.skin + '"/>' +
      p.front + dot(20.8, 20.5, 1.05, INK) + dot(27.2, 20.5, 1.05, INK) +
      '<path d="M21.5 25.5Q24 27.8 26.5 25.5" fill="none" stroke="' + (p.mouth || INK) + '" stroke-width="1.1" stroke-linecap="round"/>';
  }
  var PLAIN = '<rect width="48" height="48" fill="#CBD5E1"/>' + dot(24, 19, 8.5, '#64748B') + path('M8 48Q8 32 24 32 40 32 40 48Z', '#64748B');

  window.avatarSvg = function (name) {
    var key = String(name || '').trim().toLowerCase();
    return '<svg class="avatar" viewBox="0 0 48 48" aria-hidden="true">' + (Object.hasOwn(PEOPLE, key) ? person(PEOPLE[key]) : PLAIN) + '</svg>';
  };
})();
