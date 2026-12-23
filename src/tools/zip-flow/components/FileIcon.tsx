import React from 'react';
import { File, FileArchive, FileImage, FileMusic, FileText, FileVideo, Folder } from 'lucide-react';
import { kindOf } from '../lib/presets';

const ICON = { image: FileImage, video: FileVideo, audio: FileMusic, pdf: FileText, text: FileText, archive: FileArchive, other: File };
export function FileIcon({ path, folder }: { path: string; folder?: boolean }) { const I = folder ? Folder : ICON[kindOf(path)]; return <I aria-hidden="true" className={folder ? 'w-5 h-5 shrink-0 fill-acc text-acc-ink/30' : 'w-5 h-5 shrink-0 text-ui-muted'} strokeWidth={1.75} />; }
