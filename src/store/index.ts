import { configureStore, createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type View = "resumen" | "rutas" | "clientes" | "picking";

type UiState = {
  view: View;
  route: string;
  focusClient: string | null;
  bannerOpen: boolean;
};

const initialState: UiState = { view: "resumen", route: "R01", focusClient: null, bannerOpen: true };

const ui = createSlice({
  name: "ui",
  initialState,
  reducers: {
    setView(state, action: PayloadAction<View>) {
      state.view = action.payload;
    },
    selectRoute(state, action: PayloadAction<string>) {
      state.route = action.payload;
      state.focusClient = null;
    },
    showClient(state, action: PayloadAction<{ route: string; client: string }>) {
      state.route = action.payload.route;
      state.focusClient = action.payload.client;
      state.view = "rutas";
    },
    openRoute(state, action: PayloadAction<string>) {
      state.route = action.payload;
      state.focusClient = null;
      state.view = "rutas";
    },
    closeBanner(state) {
      state.bannerOpen = false;
    },
  },
});

export const { setView, selectRoute, showClient, openRoute, closeBanner } = ui.actions;

export function makeStore() {
  return configureStore({ reducer: { ui: ui.reducer } });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
