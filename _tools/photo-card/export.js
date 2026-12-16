let destination;

export function photoTitle(file) {
  return file.name.replace(/\.[^.]+$/, '');
}

async function existingFile(folder, name) {
  try {
    return await (await folder.getFileHandle(name)).getFile();
  } catch (error) {
    if (error.name !== 'NotFoundError') throw error;
    return null;
  }
}

async function write(folder, name, value) {
  const handle = await folder.getFileHandle(name, { create: true });
  const stream = await handle.createWritable();
  await stream.write(value);
  await stream.close();
}

export async function saveCard(photo, data) {
  if (!window.showDirectoryPicker) {
    throw new Error('Open this editor in desktop Chrome or Edge on localhost to export directly to assets/photocards.');
  }
  const title = photoTitle(photo);
  if (!title || title.startsWith('.') || title.startsWith('_')) {
    throw new Error('Rename the photo without a leading dot or underscore so GitHub Pages can serve it.');
  }
  if (!destination || await destination.queryPermission({ mode: 'readwrite' }) !== 'granted') {
    const selected = await window.showDirectoryPicker({ id: 'photocards', mode: 'readwrite' });
    if (selected.name !== 'photocards') throw new Error('Select the assets/photocards folder in your project.');
    destination = selected;
  }

  const folder = await destination.getDirectoryHandle(title, { create: true });
  const jsonName = title + '.json';
  const previous = await existingFile(folder, jsonName);
  const existing = await existingFile(folder, photo.name);
  if (existing) {
    const bytes = new Uint8Array(await existing.arrayBuffer());
    const incoming = new Uint8Array(await photo.arrayBuffer());
    if (bytes.length !== incoming.length || !bytes.every((b, i) => b === incoming[i])) {
      throw new Error('A different photo already has this name. Rename your new photo before exporting.');
    }
  }
  if (previous && !confirm('Replace the existing ' + title + '/' + jsonName + '?')) return;
  if (!existing) await write(folder, photo.name, photo);
  await write(folder, jsonName, JSON.stringify(data, null, 2) + '\n');
  return 'photocards/' + title + '/' + jsonName;
}
