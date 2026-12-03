export type FarmStackParams = {
  Farms: undefined;
  FarmDetail: { id: number; name: string };
  FarmMembers: { farmId: number; farmName: string; canManageFarm: boolean };
  Zone: { id: number; name: string };
  SeasonDetail: { id: number; code?: string };
};

export type SeasonStackParams = {
  Seasons: undefined;
  SeasonDetail: { id: number; code?: string };
  Crops: undefined;
};
