package android.app; import android.content.*; import android.os.Bundle; import android.view.*; public class Activity extends ContextWrapper { protected void onCreate(Bundle b){} protected void onResume(){} protected void onPause(){}
 public void setShowWhenLocked(boolean b){} public void setTurnScreenOn(boolean b){} public Window getWindow(){return null;} public final void requestPermissions(String[] p,int c){} public int checkSelfPermission(String p){return 0;}
 public void onRequestPermissionsResult(int c,String[] p,int[] r){} public void setContentView(View v){} public void finish(){} }
