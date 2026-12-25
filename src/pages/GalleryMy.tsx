import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { galleryApi } from "@/lib/api";
import { AlbumBrowser } from "@/components/gallery/AlbumBrowser";
import { CreateAlbumDialog } from "@/components/gallery/CreateAlbumDialog";

export default function GalleryMy() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const albumsQuery = useQuery({
    queryKey: ["gallery", "my"],
    queryFn: galleryApi.listMyAlbums,
  });

  return (
    <AppLayout
      title="My albums"
      backTo="/gallery"
      pullToRefresh={async () => {
        await queryClient.refetchQueries({ queryKey: ["gallery"] });
      }}
    >
      <div className="space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Button variant="ghost" asChild className="press -ml-3 mb-1 hidden min-h-11 gap-2 md:inline-flex">
              <Link to="/gallery">
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Gallery
              </Link>
            </Button>
            <h1 className="text-2xl font-bold md:text-3xl">My albums</h1>
            <p className="text-muted-foreground">Your albums, both approved and waiting for approval</p>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="press min-h-11 gap-2">
            <Plus className="h-4 w-4" aria-hidden />
            Create album
          </Button>
        </div>

        <AlbumBrowser
          albumsQuery={albumsQuery}
          searchPlaceholder="Search your albums"
          emptyTitle="You haven't created an album yet"
          emptyDescription="Create an album to share your photos with the community. Admins approve it before others can see it."
          onCreate={() => setCreateOpen(true)}
        />
      </div>

      <CreateAlbumDialog open={createOpen} onOpenChange={setCreateOpen} />
    </AppLayout>
  );
}
