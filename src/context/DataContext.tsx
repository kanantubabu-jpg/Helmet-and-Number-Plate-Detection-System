import React, { createContext, useContext, useState } from 'react';
import { IDataStrategy } from '@/strategies/DataStrategy';
import { defaultLocalStrategy } from '@/strategies/LocalDataStrategy';

interface DataContextType {
  strategy: IDataStrategy;
  setStrategy: (strategy: IDataStrategy) => void;
}

const DataContext = createContext<DataContextType>({
  strategy: defaultLocalStrategy,
  setStrategy: () => {}
});

export const DataProvider: React.FC<{ children: React.ReactNode; initialStrategy?: IDataStrategy }> = ({
  children,
  initialStrategy = defaultLocalStrategy
}) => {
  const [strategy, setStrategy] = useState<IDataStrategy>(initialStrategy);

  return (
    <DataContext.Provider value={{ strategy, setStrategy }}>
      {children}
    </DataContext.Provider>
  );
};

export const useDataStrategy = (): IDataStrategy => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useDataStrategy must be used within a DataProvider');
  }
  return context.strategy;
};
