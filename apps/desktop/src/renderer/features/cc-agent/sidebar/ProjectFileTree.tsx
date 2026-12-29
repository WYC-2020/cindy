import { useMemo, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { createLogger } from '@/lib/logger';

import { useFileTree, type DirEntry } from '@/features/cc-agent/workdir-browse/hooks/useFileTree';
import { FileTreeView } from '@/features/cc-agent/workdir-browse/FileTreeView';
import { FileFilterInput } from '@/features/cc-agent/workdir-browse/FileFilterInput';
import { FilterResultList } from '@/features/cc-agent/workdir-browse/FilterResultList';
import { FILTER_RESULT_LIMIT, filterFiles } from '@/features/cc-agent/workdir-browse/lib/filterFiles';
import { toOsAbsolutePath } from '@/features/cc-agent/workdir-browse/lib/fileMeta';
import { useFileBrowserPreference } from '@/hooks/useFileBrowserPreference';
import { useProjectFileList } from '@/features/cc-agent/workdir-browse/hooks/useProjectFileList';

const log = createLogger('project-file-tree');

export interface ProjectFileTreeProps {
  workdir: string;
  remoteHostId?: string | null;
  deviceId?: string | null;
}

export function ProjectFileTree({
  workdir,
  remoteHostId = null,
  deviceId = null,
}: ProjectFileTreeProps) {
  const { t } = useTranslation();
  const { showIgnoredDirs } = useFileBrowserPreference();
  const [filterQuery, setFilterQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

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

  const handleSelectFile = useCallback((relPath: string) => {
    setSelectedPath(relPath);
  }, []);

  const handleSelectFromFilter = useCallback((relPath: string) => {
    setSelectedPath(relPath);
  }, []);

  const handleCopyFilePath = useCallback(
    async (entry: DirEntry) => {
      const abs = toOsAbsolutePath(workdir, entry.relPath);
      try {
        await navigator.clipboard.writeText(abs);
        toast.success(t('ccAgent.sidebar.fileTree.pathCopied'));
      } catch (err) {
        log.warn('clipboard write failed', err);
        toast.warning(t('ccAgent.sidebar.fileTree.copyFailed'));
      }
    },
    [workdir, t],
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
    <div className="flex h-full w-full min-h-0 flex-col">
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
          onSelectFile={handleSelectFromFilter}
        />
      ) : (
        <FileTreeView
          tree={tree}
          scrollScope="project-file-tree"
          selectedPath={selectedPath}
          onSelectFile={handleSelectFile}
          onRetry={handleRefresh}
          onCopyFilePath={handleCopyFilePath}
          onRevealInFolder={remoteHostId || deviceId ? undefined : handleRevealInFolder}
        />
      )}
    </div>
  );
}
