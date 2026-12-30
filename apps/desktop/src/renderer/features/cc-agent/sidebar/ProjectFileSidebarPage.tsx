import { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useComposerEditorBridge } from '@/components/new-chat/ComposerEditorContext';
import { useFileBrowserPreference } from '@/hooks/useFileBrowserPreference';
import { createLogger } from '@/lib/logger';
import { toast } from '@/lib/toast';
import type { ProjectNode } from '../lib/projectGrouping';
import { FileFilterInput } from '../workdir-browse/FileFilterInput';
import { FileTreeView } from '../workdir-browse/FileTreeView';
import { FilterResultList } from '../workdir-browse/FilterResultList';
import { useFileTree, type DirEntry } from '../workdir-browse/hooks/useFileTree';
import { useProjectFileList } from '../workdir-browse/hooks/useProjectFileList';
import { basename, toOsAbsolutePath } from '../workdir-browse/lib/fileMeta';
import { FILTER_RESULT_LIMIT, filterFiles } from '../workdir-browse/lib/filterFiles';

const log = createLogger('project-file-sidebar-page');

export interface ProjectFileSidebarPageProps {
  project: ProjectNode;
  onBack: () => void;
}

export function ProjectFileSidebarPage({ project, onBack }: ProjectFileSidebarPageProps) {
  const { t } = useTranslation();
  const { showIgnoredDirs } = useFileBrowserPreference();
  const bridge = useComposerEditorBridge();
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const workdir = project.workingDir;
  const remoteHostId = project.remoteHostId ?? null;
  const deviceId = project.deviceLinkDeviceId ?? null;

  const tree = useFileTree({
    workdir,
    remoteHostId,
    deviceId,
    hideMetaFiles: true,
    docMode: false,
    showIgnoredDirs,
  });

  const projectFiles = useProjectFileList(workdir, remoteHostId, deviceId, {
    enabled: filterQuery.trim() !== '',
  });

  const filteredFiles = useMemo(
    () => filterFiles(filterQuery, projectFiles.files),
    [filterQuery, projectFiles.files],
  );

  const copyText = useCallback(
    async (text: string, successKey: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t(successKey));
      } catch (err) {
        log.warn('clipboard write failed', err);
        toast.warning(t('ccAgent.sidebar.fileTree.copyFailed'));
      }
    },
    [t],
  );

  const copyPath = useCallback(
    (relPath: string) => {
      void copyText(toOsAbsolutePath(workdir, relPath), 'ccAgent.sidebar.fileTree.pathCopied');
    },
    [copyText, workdir],
  );

  const referenceEntry = useCallback(
    (kind: 'file' | 'dir', relPath: string, name: string) => {
      setSelectedPath(relPath);
      const editor = bridge?.editorRef.current ?? null;
      if (bridge && editor && !editor.isDestroyed) {
        bridge.insertMention(kind, relPath, name);
        return;
      }
      copyPath(relPath);
    },
    [bridge, copyPath],
  );

  const referenceFile = useCallback(
    (relPath: string) => {
      referenceEntry('file', relPath, basename(relPath));
    },
    [referenceEntry],
  );

  const handleInsertMention = useCallback(
    (entry: DirEntry) => {
      referenceEntry(
        entry.type === 'directory' ? 'dir' : 'file',
        entry.relPath,
        entry.name || basename(entry.relPath),
      );
    },
    [referenceEntry],
  );

  const handleCopyFilePath = useCallback(
    (entry: DirEntry) => {
      copyPath(entry.relPath);
    },
    [copyPath],
  );

  const handleCopyRelativePath = useCallback(
    (entry: DirEntry) => {
      void copyText(entry.relPath, 'ccAgent.sidebar.fileTree.pathCopied');
    },
    [copyText],
  );

  const handleCopyEntryName = useCallback(
    (entry: DirEntry) => {
      void copyText(entry.name, 'ccAgent.sidebar.fileTree.nameCopied');
    },
    [copyText],
  );

  const handleRefresh = useCallback(() => {
    void tree.refresh();
    projectFiles.refresh();
  }, [tree, projectFiles]);

  const handleRevealInFolder = useCallback(
    async (entry: DirEntry) => {
      const abs = toOsAbsolutePath(workdir, entry.relPath);
      const res = await window.electronAPI.showItemInFolder({ filePath: abs });
      if (!res.success) {
        log.warn('reveal in folder failed', { relPath: entry.relPath, error: res.error });
      }
    },
    [workdir],
  );

  return (
    <div
      data-project-files-page={project.projectKey}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex shrink-0 items-center px-2 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="flex h-7 items-center gap-1 rounded-full px-2 text-xs font-medium text-sidebar-muted transition-colors hover:bg-sidebar-item-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)]"
        >
          <ArrowLeft size={13} strokeWidth={2} aria-hidden />
          {t('ccAgent.sidebar.fileTree.backToTasks')}
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 px-3 pb-0.5 pt-1.5">
        <FolderOpen
          size={15}
          strokeWidth={1.8}
          aria-hidden
          className="shrink-0 text-[var(--folder-item-icon)]"
        />
        <span
          className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--sidebar-nav-text)]"
          title={workdir}
        >
          {project.displayName}
        </span>
      </div>
      <div className="min-h-0 flex-1">
        <div className="flex h-full flex-col">
          <FileFilterInput value={filterQuery} onChange={setFilterQuery} />
          {filterQuery ? (
            <FilterResultList
              files={filteredFiles}
              truncated={
                projectFiles.truncated || filteredFiles.length >= FILTER_RESULT_LIMIT
              }
              isLoading={projectFiles.isLoading}
              indexError={projectFiles.error}
              selectedPath={selectedPath}
              onSelectFile={referenceFile}
            />
          ) : (
            <FileTreeView
              tree={tree}
              scrollScope="project-file-sidebar"
              selectedPath={selectedPath}
              onSelectFile={referenceFile}
              onRetry={handleRefresh}
              onInsertMention={handleInsertMention}
              onCopyFilePath={handleCopyFilePath}
              onCopyRelativePath={handleCopyRelativePath}
              onCopyEntryName={handleCopyEntryName}
              onRevealInFolder={
                remoteHostId || deviceId ? undefined : handleRevealInFolder
              }
            />
          )}
        </div>
      </div>
      <div className="shrink-0 px-3 pb-1 pt-1.5 text-11 text-sidebar-muted">
        {t('ccAgent.sidebar.fileTree.pageHint')}
      </div>
    </div>
  );
}
