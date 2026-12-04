import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";
import { coursesApi, errorMessage } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

/** 로그인한 사용자가 저장한 코스 ID — 카드·상세의 저장 버튼 상태에 사용합니다. */
export function useSavedIds() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["saved-ids", user?.id], queryFn: coursesApi.savedIds, enabled: Boolean(user), staleTime: 60_000 });
}

export function useToggleSave() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ id, saved }: { id: number; saved: boolean }) => coursesApi.save(id, saved),
    onMutate: async ({ id, saved }) => {
      const key = ["saved-ids", user?.id];
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<number[]>(key);
      client.setQueryData<number[]>(key, (ids = []) => (saved ? [id, ...ids.filter((x) => x !== id)] : ids.filter((x) => x !== id)));
      return { previous };
    },
    onError: (error, _v, ctx) => {
      client.setQueryData(["saved-ids", user?.id], ctx?.previous);
      toast.error(errorMessage(error));
    },
    onSuccess: (result) => {
      toast.success(result.saved ? "코스를 저장했어요." : "저장을 취소했어요.", { autoClose: 1500 });
      client.invalidateQueries({ queryKey: ["courses"] });
      client.invalidateQueries({ queryKey: ["course", result.courseId] });
      client.invalidateQueries({ queryKey: ["saved-courses"] });
    },
  });
  return (id: number, saved: boolean) => {
    if (!user) {
      toast.info("로그인하면 코스를 저장할 수 있어요.");
      navigate("/login");
      return;
    }
    mutation.mutate({ id, saved });
  };
}
