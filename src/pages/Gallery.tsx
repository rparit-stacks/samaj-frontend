import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderOpen, Plus } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { galleryApi } from "@/lib/api";
import { AlbumBrowser } from "@/components/gallery/AlbumBrowser";
import { CreateAlbumDialog } from "@/components/gallery/CreateAlbumDialog";

export default function Gallery() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const albumsQuery = useQuery({
    queryKey: ["gallery", "albums"],
    queryFn: galleryApi.listAlbums,
  });

  return (
    <AppLayout
      title="Gallery"
      pullToRefresh={async () => {
        await queryClient.refetchQueries({ queryKey: ["gallery"] });
      }}
    >
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Photo gallery</h1>
            <p className="text-muted-foreground">Albums shared by the community</p>
          </div>
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Button variant="outline" asChild className="press min-h-11 gap-2">
              <Link to="/gallery/me">
                <FolderOpen className="h-4 w-4" aria-hidden />
                My albums
              </Link>
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="press min-h-11 gap-2">
              <Plus className="h-4 w-4" aria-hidden />
              Create album
            </Button>
          </div>
        </div>

        <AlbumBrowser
          albumsQuery={albumsQuery}
          searchPlaceholder="Search albums"
          emptyTitle="No albums yet"
          emptyDescription="Be the first to share photos from a community event."
          onCreate={() => setCreateOpen(true)}
        />
      </div>

      <CreateAlbumDialog open={createOpen} onOpenChange={setCreateOpen} />
    </AppLayout>
  );
}
