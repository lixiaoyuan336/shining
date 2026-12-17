/* Expression stickers extracted from the two uploaded sticker sheets. */
(function () {
  const B = (window.SHICANG = window.SHICANG || {});
  const faceFiles = [
    'assets/expressions/face-01.png',
    'assets/expressions/face-02.png',
    'assets/expressions/face-03.png',
    'assets/expressions/face-04.png',
    'assets/expressions/face-05.png',
    'assets/expressions/face-06.png',
    'assets/expressions/face-07.png',
    'assets/expressions/face-08.png',
    'assets/expressions/face-09.png',
    'assets/expressions/face-10.png',
    'assets/expressions/face-11.png',
    'assets/expressions/face-12.png',
    'assets/expressions/face-13.png',
    'assets/expressions/face-14.png',
    'assets/expressions/face-15.png',
    'assets/expressions/face-16.png',
    'assets/expressions/face-17.png',
    'assets/expressions/face-18.png',
    'assets/expressions/face-19.png',
    'assets/expressions/face-20.png',
    'assets/expressions/face-21.png',
    'assets/expressions/face-22.png',
    'assets/expressions/face-23.png',
    'assets/expressions/face-24.png',
    'assets/expressions/face-25.png',
    'assets/expressions/face-26.png',
    'assets/expressions/face-27.png',
    'assets/expressions/face-28.png',
    'assets/expressions/face-29.png',
    'assets/expressions/face-30.png'
  ];
  const faces = faceFiles.map(function (src, i) {
    const n = String(i + 1).padStart(2, '0');
    return { id: 'face-' + n, kind: 'face', src: src, label: '圆脸表情 ' + (i + 1) };
  });
  const blobNames = [
    'Hi there!', 'So happy!', 'You did it!', 'Take a deep breath.',
    'Hmm...', "Let's go!", 'Big hug!', 'Not today.',
    'Wow!', 'Need a nap.', 'Good job!', 'Not impressed.',
    'Coffee first.', 'Overthinking...', 'It is what it is.', 'Celebrate you!'
  ];
  const blobFiles = [
    'assets/expressions/blob-01.png',
    'assets/expressions/blob-02.png',
    'assets/expressions/blob-03.png',
    'assets/expressions/blob-04.png',
    'assets/expressions/blob-05.png',
    'assets/expressions/blob-06.png',
    'assets/expressions/blob-07.png',
    'assets/expressions/blob-08.png',
    'assets/expressions/blob-09.png',
    'assets/expressions/blob-10.png',
    'assets/expressions/blob-11.png',
    'assets/expressions/blob-12.png',
    'assets/expressions/blob-13.png',
    'assets/expressions/blob-14.png',
    'assets/expressions/blob-15.png',
    'assets/expressions/blob-16.png'
  ];
  const blobs = blobNames.map(function (name, i) {
    const n = String(i + 1).padStart(2, '0');
    return { id: 'blob-' + n, kind: 'blob', src: blobFiles[i], label: name };
  });
  B.EXPRESSIONS = faces.concat(blobs);
  B.EXPRESSION_PACKS = [
    { id: 'faces', name: '圆脸表情', items: faces },
    { id: 'blobs', name: '云朵伙伴', items: blobs }
  ];
  B.MOOD_FACES = {
    calm: 'assets/expressions/blob-04.png',
    joy: 'assets/expressions/blob-03.png',
    content: 'assets/expressions/face-03.png',
    tired: 'assets/expressions/blob-10.png',
    miss: 'assets/expressions/blob-07.png',
    emo: 'assets/expressions/blob-08.png',
    tipsy: 'assets/expressions/face-11.png',
    hope: 'assets/expressions/blob-09.png'
  };
})();
