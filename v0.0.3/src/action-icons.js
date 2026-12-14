export function actionIcon(name) {
  const image = document.createElement('img');
  image.className = 'action-icon';
  image.src = `${import.meta.env.BASE_URL}icons/${name}.png`;
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.draggable = false;
  return image;
}
