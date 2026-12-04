import { createProject, createAsset, createMediaClip, createTextClip } from '../src/core/project.js';
import { addAsset, addClip, defaultTrackFor } from '../src/core/timeline.js';

/** Proyecto de ejemplo: video 10s en V1 (0-10) y audio 8s en A1 (2-10). */
export function sampleProject() {
  let project = createProject();
  const video = createAsset({ name: 'a.mp4', type: 'video', duration: 10, width: 1920, height: 1080 });
  const audio = createAsset({ name: 'b.mp3', type: 'audio', duration: 8 });
  const image = createAsset({ name: 'c.png', type: 'image', width: 100, height: 100 });
  project = [video, audio, image].reduce(addAsset, project);
  const videoClip = createMediaClip(video, defaultTrackFor(project, 'video').id, 0);
  const audioClip = createMediaClip(audio, defaultTrackFor(project, 'audio').id, 2);
  project = addClip(addClip(project, videoClip), audioClip);
  return { project, video, audio, image, videoClip, audioClip };
}

export { createTextClip, createMediaClip };
