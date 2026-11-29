import './style.css';
import { startExperience } from './controllers/session';

const viewport = document.querySelector('#viewport');
const errorMessage = document.querySelector('#webgl-error');
if (!(viewport instanceof HTMLElement) || !(errorMessage instanceof HTMLElement)) {
  throw new Error('Falta el contenedor de la vista 3D.');
}

startExperience(viewport, errorMessage);
