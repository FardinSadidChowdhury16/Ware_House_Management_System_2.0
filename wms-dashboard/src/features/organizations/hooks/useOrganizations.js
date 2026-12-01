import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { organizationsApi } from "../api/organizationsApi.js";

const EMPTY_ARRAY = Object.freeze([]);
const ORG_KEY = ["organizations", "list"];

export function useOrganizations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ORG_KEY,
    queryFn: () => organizationsApi.listOrganizations(),
    staleTime: 60 * 1000,
    refetchOnMount: false,
  });

  const createMutation = useMutation({
    mutationFn: organizationsApi.createOrganization,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ORG_KEY }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => organizationsApi.updateOrganization(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ORG_KEY }),
  });

  const toggleMutation = useMutation({
    mutationFn: organizationsApi.toggleOrganizationStatus,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ORG_KEY }),
  });

  return {
    organizations: query.data ?? EMPTY_ARRAY,
    isLoading: query.isLoading,
    createOrganization: createMutation.mutateAsync,
    updateOrganization: updateMutation.mutateAsync,
    toggleOrganizationStatus: toggleMutation.mutateAsync,
    refetch: query.refetch,
  };
}
